#!/usr/bin/env node
/**
 * Pixel HQ Automated Smoke & Security Guard Test Suite (Zero-Dependency Node ESM)
 * Verifies:
 * 1. MCP Server JSON-RPC protocol, path-traversal protection, custom lead roster, meeting dispatch, rollback stats, daily report review, QA pipeline
 * 2. Lifecycle Hook Antigravity protojson payload parsing (`conversationId`, `toolCall.name`, `toolCall.args.Path`, `toolCall.args.CommandLine`), path fence (POSIX & Windows), shell escape guard (POSIX & PowerShell), budget cap, termination guard, file locks & Stop cleanup
 * 3. UI inline <script> syntax, absence of blocking window.prompt/confirm/alert calls, and ui/pixel-office.html === docs/index.html sync
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pixel-hq-test-"));
const dataDir = path.join(tmpDir, "data");

function runMcpSequence(messages) {
  const input = messages.map((m) => JSON.stringify(m)).join("\n") + "\n";
  // Strip Antigravity LS env vars so automated tests NEVER spawn real live conversations!
  const isolatedEnv = { ...process.env };
  delete isolatedEnv.ANTIGRAVITY_LS_ADDRESS;
  delete isolatedEnv.ANTIGRAVITY_CSRF_TOKEN;
  delete isolatedEnv.ANTIGRAVITY_PROJECT_ID;
  delete isolatedEnv.ANTIGRAVITY_CONVERSATION_ID;
  const res = spawnSync(process.execPath, [path.join(ROOT, "scripts", "office-mcp-server.mjs"), "--data-dir", dataDir], {
    input,
    encoding: "utf8",
    env: isolatedEnv,
    timeout: 15000,
  });
  assert.equal(res.status, 0, `MCP server exited with ${res.status}: ${res.stderr}`);
  return res.stdout
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

function runHook(event, payload) {
  const res = spawnSync(process.execPath, [path.join(ROOT, "scripts", "hook-tracker.mjs"), "--event", event], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    env: { ...process.env, PLUGIN_DATA: dataDir },
    timeout: 10000,
  });
  assert.equal(res.status, 0, `Hook exited with ${res.status}: ${res.stderr}`);
  return JSON.parse(res.stdout.trim() || "{}");
}

try {
  // === 1. MCP Server Tests ===
  const mcpReplies = runMcpSequence([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {} } },
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "create_project", arguments: { projectId: "../evil", title: "Bad", objective: "Bad" } } },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "create_project", arguments: { projectId: "proj-alpha", title: "Alpha", objective: "Ship MVP", workspacePath: "C:\\Workspace\\Alpha" } } },
    { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "manage_department_roster", arguments: { projectId: "proj-alpha", action: "hire", departmentId: "lead-ai", roleZh: "AI 算法主管", rig: "rtx5090" } } },
    { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "update_department_thread", arguments: { projectId: "proj-alpha", departmentId: "lead-ai", status: "working", currentTask: "训练推理模型" } } },
    { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "hire_contractor", arguments: { projectId: "proj-alpha", departmentId: "lead-ai", contractorId: "c-01", sessionId: "conv-c01", label: "外包算法#1", task: "写检索模块", allowedPaths: ["src/rag"], maxToolCalls: 2 } } },
    { jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "convene_all_hands_meeting", arguments: { projectId: "proj-alpha", goal: "上线闭环", attendees: ["director", "docControl", "neon", "carbon", "lead-ai"], keepOpen: true } } },
    { jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "dismiss_meeting_and_dispatch", arguments: { projectId: "proj-alpha", actionItems: [{ departmentId: "carbon", task: "复核围栏" }, { departmentId: "director", task: "看ROI" }, { departmentId: "docControl", task: "归档纪要" }, { departmentId: "lead-ai", task: "压测接口" }] } } },
    { jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "submit_daily_report", arguments: { projectId: "proj-alpha", completed: ["完成 RAG"], tomorrowPlan: ["联调"] } } },
    { jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: "hire_contractor", arguments: { projectId: "proj-alpha", departmentId: "backend", contractorId: "c-rb", sessionId: "conv-rb", label: "回滚测试工", task: "测试回滚", allowedPaths: ["src/api"], maxToolCalls: 5 } } },
    { jsonrpc: "2.0", id: 12, method: "tools/call", params: { name: "rollback_contractor", arguments: { projectId: "proj-alpha", contractorId: "c-rb", reason: "回归失败" } } },
  ]);

  assert.equal(mcpReplies[0].result.serverInfo.version, "2.6.0");
  assert.ok(mcpReplies[1].result.tools.length >= 28, "Expected at least 28 MCP tools");
  // Path traversal rejected
  assert.equal(mcpReplies[2].result.isError, true, "Path traversal projectId must fail");
  // Custom lead created & updated
  assert.equal(mcpReplies[3].result.isError, undefined);
  assert.equal(mcpReplies[4].result.isError, undefined);
  assert.equal(mcpReplies[5].result.isError, undefined);
  // Meeting dispatch reached carbon, director, docControl, and custom lead
  const snapAfterMeeting = mcpReplies[8].result.structuredContent;
  assert.equal(snapAfterMeeting.carbonQa.currentTask, "复核围栏");
  assert.equal(snapAfterMeeting.director.currentTask, "看ROI");
  assert.equal(snapAfterMeeting.docControl.currentTask, "归档纪要");
  const customLead = snapAfterMeeting.projects[0].departments.find((d) => d.id === "lead-ai");
  assert.equal(customLead.currentTask, "压测接口");
  // Rollback excluded from activeContractors (only c-01 remains active)
  const snapAfterRollback = mcpReplies[11].result.structuredContent;
  assert.equal(snapAfterRollback.activeContractors, 1, "Rolled-back contractor must not be counted as active");

  // Daily report review, workspacePath update & live thought streaming persistence
  const reportId = mcpReplies[9].result.structuredContent.projects[0].dailyReports[0].id;
  const reviewReplies = runMcpSequence([
    { jsonrpc: "2.0", id: 20, method: "tools/call", params: { name: "review_daily_report", arguments: { projectId: "proj-alpha", reportId, bossStatus: "read" } } },
    { jsonrpc: "2.0", id: 21, method: "tools/call", params: { name: "update_project_workspace", arguments: { projectId: "proj-alpha", workspacePath: "D:\\Projects\\Alpha-V2" } } },
    { jsonrpc: "2.0", id: 22, method: "tools/call", params: { name: "report_agent_thought", arguments: { actor: "director", status: "thinking", phase: "finding", currentTask: "诊断核心架构缺陷", thought: "已读完核心模块，发现模块边界耦合与缺少幂等保护两个关键风险。" } } },
    { jsonrpc: "2.0", id: 23, method: "tools/call", params: { name: "report_agent_thought", arguments: { actor: "lead-ai", projectId: "proj-alpha", status: "coding", phase: "progress", currentTask: "编写检索接口", thought: "正在实现混合检索打分器。" } } },
    { jsonrpc: "2.0", id: 24, method: "tools/call", params: { name: "dispatch_role_task", arguments: { actor: "director", projectId: "proj-alpha", task: "诊断核心架构缺陷", model: "pro" } } },
    { jsonrpc: "2.0", id: 25, method: "tools/call", params: { name: "bind_actor_conversation", arguments: { actor: "director", projectId: "proj-alpha", conversationId: "conv-dir-001", model: "pro", task: "诊断核心架构缺陷" } } },
    { jsonrpc: "2.0", id: 26, method: "tools/call", params: { name: "handoff_role_task", arguments: { projectId: "proj-alpha", fromActor: "director", toActor: "lead-ai", task: "按总监结论输出架构改造方案", handoffContext: "模块解耦+幂等保护", model: "pro" } } },
    { jsonrpc: "2.0", id: 27, method: "tools/call", params: { name: "sync_agent_conversations", arguments: {} } },
    { jsonrpc: "2.0", id: 280, method: "tools/call", params: { name: "submit_executive_review", arguments: { projectId: "proj-alpha", headline: "Alpha 架构收敛简报", bossFocusMetrics: ["闭环率"], directive: "优先解耦核心域", portfolioCalls: ["proj-alpha -> 聚焦"] } } },
    { jsonrpc: "2.0", id: 281, method: "tools/call", params: { name: "review_executive_report", arguments: { action: "deliver_to_boss", routedTo: "boss" } } },
    { jsonrpc: "2.0", id: 282, method: "tools/call", params: { name: "review_executive_report", arguments: { action: "mark_read", bossNotes: "同意推进" } } },
  ]);
  assert.equal(reviewReplies[0].result.structuredContent.projects[0].dailyReports[0].bossStatus, "read");
  assert.equal(reviewReplies[1].result.structuredContent.projects[0].workspacePath, "D:\\Projects\\Alpha-V2");
  assert.equal(reviewReplies[2].result.structuredContent.director.status, "thinking");
  assert.equal(reviewReplies[2].result.structuredContent.director.thoughts.length, 1);
  assert.equal(reviewReplies[3].result.structuredContent.projects[0].departments.find((d) => d.id === "lead-ai").thoughts.length, 1);
  assert.ok(reviewReplies[3].result.structuredContent.liveFeed.length >= 2, "liveFeed must record thought events");
  assert.ok(reviewReplies[4].result.structuredContent.lastDispatch.prompt.includes("诊断核心架构缺陷"), "dispatch_role_task must build full role prompt");
  assert.equal(reviewReplies[5].result.structuredContent.director.conversationId, "conv-dir-001");
  assert.ok(reviewReplies[6].result.structuredContent.handoffs.length >= 1, "handoff_role_task must log handoff chain");
  assert.equal(reviewReplies[6].result.structuredContent.handoffs[0].fromActor, "director");
  assert.equal(reviewReplies[6].result.structuredContent.handoffs[0].toActor, "lead-ai");
  assert.equal(reviewReplies[7].result.isError, undefined, "sync_agent_conversations must succeed");
  assert.equal(reviewReplies[8].result.structuredContent.director.status, "done", "submit_executive_review must mark director done");
  assert.equal(reviewReplies[8].result.structuredContent.director.runState, "RUN_STATE_IDLE", "submit_executive_review must clear director runState");
  assert.ok(reviewReplies[8].result.structuredContent.bossInbox.some((x) => x.type === "executive_report"), "submit_executive_review must surface report in bossInbox");
  assert.equal(reviewReplies[9].result.structuredContent.executiveReviews[0].routedTo, "boss");
  assert.equal(reviewReplies[10].result.structuredContent.executiveReviews[0].bossStatus, "read");
  // Orca-style Workflow DAG tests (parallel fan-out, ask/reply, Boss Decision Gate, cycle check)
  const wfReplies = runMcpSequence([
    { jsonrpc: "2.0", id: 30, method: "tools/call", params: { name: "create_workflow_run", arguments: {
      projectId: "proj-alpha",
      title: "Cycle Test",
      tasks: [
        { id: "A", title: "A", actor: "director", spec: "A", dependsOn: ["B"] },
        { id: "B", title: "B", actor: "lead-ai", spec: "B", dependsOn: ["A"] },
      ],
    } } },
    { jsonrpc: "2.0", id: 31, method: "tools/call", params: { name: "create_workflow_run", arguments: {
      projectId: "proj-alpha",
      title: "SZMOM Arch Pipeline",
      goal: "Diagnose and redesign",
      tasks: [
        { id: "T1", title: "Director Diagnosis", actor: "director", model: "pro", spec: "Diagnose arch", dependsOn: [] },
        { id: "T2", title: "Arch Redesign", actor: "lead-ai", model: "pro", spec: "Redesign", dependsOn: ["T1"], requireGate: true },
        { id: "T3", title: "Doc Archive", actor: "docControl", model: "flash", spec: "Archive", dependsOn: ["T2"] },
      ],
    } } },
    { jsonrpc: "2.0", id: 32, method: "tools/call", params: { name: "worker_ask_boss", arguments: { runId: "WF-001", taskId: "T1", actor: "director", question: "优先重构网关还是先拆模块？", options: ["先拆模块", "先重构网关"] } } },
    { jsonrpc: "2.0", id: 33, method: "tools/call", params: { name: "reply_worker_question", arguments: { runId: "WF-001", taskId: "T1", answer: "先拆模块" } } },
    { jsonrpc: "2.0", id: 34, method: "tools/call", params: { name: "complete_workflow_task", arguments: { runId: "WF-001", taskId: "T1", outcome: "succeeded", deliverable: "诊断结论：先解耦核心域模块。" } } },
    { jsonrpc: "2.0", id: 35, method: "tools/call", params: { name: "approve_workflow_gate", arguments: { runId: "WF-001", taskId: "T2", decision: "approve", notes: "同意按解耦方案推进" } } },
  ]);
  assert.equal(wfReplies[0].result.isError, true, "DAG cycle must be rejected");
  assert.equal(wfReplies[1].result.structuredContent.workflowRuns[0].tasks[0].status, "running", "Root T1 must auto-launch");
  assert.equal(wfReplies[2].result.structuredContent.workflowRuns[0].tasks[0].status, "asking_boss", "worker_ask_boss must pause T1");
  assert.equal(wfReplies[3].result.structuredContent.workflowRuns[0].tasks[0].status, "running", "reply_worker_question must resume T1");
  assert.equal(wfReplies[4].result.structuredContent.workflowRuns[0].tasks[0].status, "done", "T1 must settle as done");
  assert.equal(wfReplies[4].result.structuredContent.workflowRuns[0].tasks[1].status, "awaiting_gate", "Gated T2 must wait for Boss approval");
  assert.equal(wfReplies[5].result.structuredContent.workflowRuns[0].tasks[1].status, "running", "Approving gate must launch T2");

  // Restore original workspacePath for hook tests below
  runMcpSequence([
    { jsonrpc: "2.0", id: 28, method: "tools/call", params: { name: "update_project_workspace", arguments: { projectId: "proj-alpha", workspacePath: "C:\\Workspace\\Alpha" } } },
  ]);

  // === 2. Hook Tracker Antigravity Protocol & Security Tests ===
  // 2a. Allowed write inside allowedPaths with different Windows drive-letter casing
  const hAllowed = runHook("PreToolUse", {
    conversationId: "conv-c01",
    hookEventName: "PreToolUse",
    cwd: "c:\\Workspace\\Alpha",
    toolCall: { id: "t1", name: "edit_file", args: { Path: "c:\\Workspace\\Alpha\\src\\rag\\index.ts" } },
  });
  assert.equal(hAllowed.decision, undefined, `Expected allow inside allowedPaths, got: ${JSON.stringify(hAllowed)}`);

  // 2b. File conflict lock denies another session writing the same file
  const hConflict = runHook("PreToolUse", {
    conversationId: "conv-other",
    hookEventName: "PreToolUse",
    cwd: "C:\\Workspace\\Alpha",
    toolCall: { id: "t2", name: "write_file", args: { Path: "C:\\Workspace\\Alpha\\src\\rag\\index.ts" } },
  });
  assert.equal(hConflict.decision, "deny", "Expected file conflict lock denial");

  // 2c. Stop releases locks for conv-c01
  runHook("Stop", { conversationId: "conv-c01", hookEventName: "Stop" });
  const hAfterStop = runHook("PreToolUse", {
    conversationId: "conv-other",
    hookEventName: "PreToolUse",
    cwd: "C:\\Workspace\\Alpha",
    toolCall: { id: "t3", name: "write_file", args: { Path: "C:\\Workspace\\Alpha\\src\\rag\\index.ts" } },
  });
  assert.equal(hAfterStop.decision, undefined, "Expected lock to be released after Stop");

  // 2d. Path fence denies write outside allowedPaths (using Antigravity Path arg)
  const hFence = runHook("PreToolUse", {
    conversationId: "conv-c01",
    hookEventName: "PreToolUse",
    cwd: "C:\\Workspace\\Alpha",
    toolCall: { id: "t4", name: "write_file", args: { Path: "C:\\Workspace\\Alpha\\src\\secrets\\key.ts" } },
  });
  assert.equal(hFence.decision, "deny", "Expected path fence denial outside allowedPaths");

  // 2e. Shell escape guard denies PowerShell mutating command (using Antigravity CommandLine arg)
  const hPsEscape = runHook("PreToolUse", {
    conversationId: "conv-c01",
    hookEventName: "PreToolUse",
    cwd: "C:\\Workspace\\Alpha",
    toolCall: { id: "t5", name: "run_command", args: { CommandLine: "Set-Content -Path .env -Value SECRET=1" } },
  });
  assert.equal(hPsEscape.decision, "deny", "Expected PowerShell shell escape denial");

  // 2f. Read-only shell command allowed (consumes 2nd and final budget step: 2/2)
  const hReadShell = runHook("PreToolUse", {
    conversationId: "conv-c01",
    hookEventName: "PreToolUse",
    cwd: "C:\\Workspace\\Alpha",
    toolCall: { id: "t6", name: "run_command", args: { CommandLine: "node --version" } },
  });
  assert.equal(hReadShell.decision, undefined, "Expected read-only shell command to be allowed");

  // 2g. Budget cap denies 3rd call (maxToolCalls = 2)
  const hBudget = runHook("PreToolUse", {
    conversationId: "conv-c01",
    hookEventName: "PreToolUse",
    cwd: "C:\\Workspace\\Alpha",
    toolCall: { id: "t7", name: "run_command", args: { CommandLine: "node --version" } },
  });
  assert.equal(hBudget.decision, "deny", "Expected budget cap denial on 3rd tool call");

  // === 3. UI HTML Script Syntax, Modal Hygiene & Docs Sync ===
  const uiHtml = fs.readFileSync(path.join(ROOT, "ui", "pixel-office.html"), "utf8");
  const docsHtml = fs.readFileSync(path.join(ROOT, "docs", "index.html"), "utf8");
  assert.equal(uiHtml, docsHtml, "docs/index.html must match ui/pixel-office.html");

  const match = uiHtml.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match, "Inline <script> tag must exist in ui/pixel-office.html");
  new vm.Script(match[1], { filename: "pixel-office.inline.js" });

  assert.equal(/\b(window\.)?(prompt|confirm|alert)\s*\(/.test(match[1]), false, "UI must not use blocking prompt/confirm/alert dialogs inside sandboxed MCP App iframe");

  console.log("✔ All Pixel HQ MCP Server, Hook Guard, and UI checks passed!");
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
