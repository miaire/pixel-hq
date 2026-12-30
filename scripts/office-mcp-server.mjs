#!/usr/bin/env node
/**
 * Pixel Tower HQ MCP Server v1.1.0 (Foreman #1 & Ephemeral Contractor Edition)
 * Zero-dependency Node.js ESM MCP + MCP Apps server.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const dataDirIdx = args.indexOf("--data-dir");
const DATA_DIR =
  (dataDirIdx !== -1 && args[dataDirIdx + 1]) ||
  process.env.PLUGIN_DATA ||
  path.join(PLUGIN_ROOT, ".pixel-hq-data");
const REGISTRY_PATH = path.join(DATA_DIR, "hq-registry.json");
const PROJECTS_DIR = path.join(DATA_DIR, "projects");
const OFFICE_HTML_PATH = path.join(PLUGIN_ROOT, "ui", "pixel-office.html");
const PRESETS_PATH = path.join(PLUGIN_ROOT, "presets", "companies.json");
const OFFICE_UI_URI = "ui://pixel-hq/office.html";

function loadPresets() {
  try { return JSON.parse(fs.readFileSync(PRESETS_PATH, "utf8")); } catch { return {}; }
}
function getPreset(presetId = "software-studio") {
  const presets = loadPresets();
  return presets[presetId] || presets["software-studio"];
}

function createProjectLedger(projectId, floor, title, objective, presetId = "software-studio") {
  const now = new Date().toISOString();
  const preset = getPreset(presetId);
  return {
    id: projectId,
    floor,
    title,
    version: "v0.1.0",
    objective,
    phase: "planning",
    health: "green",
    hasAlert: false,
    masterPlan: null,
    deliverySummary: null,
    director: { name: `${floor}F 项目总监`, status: "planning", currentTask: `正在拆解「${title}」外包方案...`, progress: 20 },
    departments: (preset?.departments || []).map((d) => ({
      id: d.id, name: d.name, roleZh: d.roleZh, icon: d.icon, agent: d.agent, tier: d.tier,
      rig: ["product", "frontend", "design"].includes(d.id) ? "mac" : "rtx5090",
      status: "idle", progress: 0, toolCalls: 0, consecutiveErrors: 0,
      currentTask: "待发包（甲方主管）", modifiedFiles: [], threads: [], thoughts: [],
      logs: [`[init] ${d.roleZh} 已接入 ${floor}F。`], updatedAt: now,
    })),
    contractors: [], // Ephemeral contractor pool for this floor!
    gantt: [{ name: "需求拆解 & 排期", owner: "产品主管", start: 0, span: 30, pct: 20, color: "#38bdf8" }],
    requirements: [],
    bugs: [],
    decisions: [],
    docs: [],
    qaQueue: [],
    acceptanceChecklist: [],
    dailyReports: [],
    createdAt: now,
    updatedAt: now,
  };
}

function defaultExecutiveStaff() {
  return {
    carbonQa: {
      name: "首席质检官 · 碳喵",
      title: "3F 碳喵办公室 · 风控与日报审计",
      status: "reviewing",
      rig: "rtx5090",
      currentTask: "巡检路径围栏、黑匣子锁与项目日报",
      thoughts: [],
      logs: ["[init] 🔍 碳喵质检官已就位，路径围栏与黑匣子锁在线"],
    },
    director: {
      name: "战略总监",
      title: "3F 总监室 · 按需介入 · 只看大局与老板视角",
      status: "idle",
      rig: "mac",
      currentTask: "按需待命（仅老大点名时介入）",
      brief: "只盯商业价值、ROI 与关键里程碑风险，不干预日常细节。",
      bossFocus: ["🎯 关键里程碑准时率 & ROI", "💰 活跃项目 vs 运维机柜算力占比", "🚨 真正需要老大拍板的 P0 风险"],
      thoughts: [],
      logs: ["[init] 🧭 战略总监已就位（按需介入模式）"],
    },
    docControl: {
      name: "文控专员",
      title: "2F 文控工位 · 文档整理与受控归档",
      status: "idle",
      rig: "mac",
      currentTask: "待命整理 PRD / API / SOP / 会议纪要",
      thoughts: [],
      logs: ["[init] 🗂️ 2F 文控专员已就位，遵循单一有效版本 (SSOT) 规范"],
    },
  };
}

function ensureRegistry() {
  fs.mkdirSync(PROJECTS_DIR, { recursive: true });
  if (!fs.existsSync(REGISTRY_PATH)) {
    const now = new Date().toISOString();
    const preset = getPreset("software-studio");
    const staff = defaultExecutiveStaff();
    const reg = {
      officeName: "Pixel Tower HQ",
      version: "2.6.0",
      presetId: "software-studio",
      presetMeta: { title: preset.title, bossTitle: preset.bossTitle, vpTitle: preset.vpTitle, warRoomTitle: preset.warRoomTitle },
      theme: "midnight-hq",
      circuitBreakerThreshold: 3,
      enableFileConflictLock: true,
      fileLockTtlSeconds: 60,
      defaultContractorMaxCalls: 20,
      activeProjectId: null,
      activeMeeting: null,
      meetings: [],
      executiveReviews: [],
      stats: { totalHiredContractors: 0, totalDismissedContractors: 0, totalRollbacks: 0 },
      hajimiVp: {
        name: "包工头一号 · 氖喵",
        title: "二把手 / 包工头一号 · 统筹发包",
        status: "idle",
        currentFloor: "PH",
        currentTask: "在顶层二把手室喝咖啡吃小鱼干，随时发包外包工干活 🫡",
        thoughts: [],
        logs: ["[init] 包工头一号氖喵已上岗，外包劳务派遣池随时就绪！"],
      },
      ...staff,
      liveFeed: [],
      projectIds: [],
      threadBindings: {},
      fileLocks: {},
      telemetry: [],
      updatedAt: now,
    };
    atomicWriteJson(REGISTRY_PATH, reg);
    return reg;
  }
  const reg = JSON.parse(fs.readFileSync(REGISTRY_PATH, "utf8"));
  const staff = defaultExecutiveStaff();
  if (!reg.carbonQa) reg.carbonQa = staff.carbonQa;
  if (!reg.director) reg.director = staff.director;
  if (!reg.docControl) reg.docControl = staff.docControl;
  if (!reg.executiveReviews) reg.executiveReviews = [];
  if (!reg.liveFeed) reg.liveFeed = [];
  if (!reg.handoffs) reg.handoffs = [];
  if (!reg.workflowRuns) reg.workflowRuns = [];
  if (!reg.hajimiVp.thoughts) reg.hajimiVp.thoughts = [];
  if (!reg.carbonQa.thoughts) reg.carbonQa.thoughts = [];
  if (!reg.director.thoughts) reg.director.thoughts = [];
  if (!reg.docControl.thoughts) reg.docControl.thoughts = [];
  return reg;
}

const SAFE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
function isSafeId(id) {
  return typeof id === "string" && SAFE_ID_RE.test(id);
}

const STATE_LOCK_PATH = path.join(DATA_DIR, ".hq-state.lock");
let lockDepth = 0;

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function withDataLock(fn) {
  if (lockDepth > 0) {
    lockDepth += 1;
    try {
      return fn();
    } finally {
      lockDepth -= 1;
    }
  }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const deadline = Date.now() + 2500;
  let fd = null;
  while (fd === null) {
    try {
      fd = fs.openSync(STATE_LOCK_PATH, "wx");
      fs.writeSync(fd, `${process.pid}:${Date.now()}\n`);
    } catch (err) {
      if (err && err.code === "EEXIST") {
        try {
          const stat = fs.statSync(STATE_LOCK_PATH);
          if (Date.now() - stat.mtimeMs > 5000) {
            fs.unlinkSync(STATE_LOCK_PATH);
            continue;
          }
        } catch {}
        if (Date.now() >= deadline) {
          throw new Error("Timed out acquiring Pixel HQ state lock (.hq-state.lock)");
        }
        sleepSync(15);
      } else {
        throw err;
      }
    }
  }
  lockDepth = 1;
  try {
    return fn();
  } finally {
    lockDepth = 0;
    if (fd !== null) {
      try { fs.closeSync(fd); } catch {}
      try { fs.unlinkSync(STATE_LOCK_PATH); } catch {}
    }
  }
}

function atomicWriteJson(filePath, data) {
  withDataLock(() => {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        fs.renameSync(tmp, filePath);
        return;
      } catch (err) {
        if ((err?.code === "EPERM" || err?.code === "EACCES") && attempt < 4) {
          sleepSync(20 * (attempt + 1));
          continue;
        }
        try { fs.unlinkSync(tmp); } catch {}
        throw err;
      }
    }
  });
}

function saveRegistry(reg) {
  reg.updatedAt = new Date().toISOString();
  fs.mkdirSync(PROJECTS_DIR, { recursive: true });
  atomicWriteJson(REGISTRY_PATH, reg);
  return reg;
}
function loadProject(pid) {
  if (!isSafeId(pid)) return null;
  const p = path.join(PROJECTS_DIR, `${pid}.json`);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
}
function saveProject(proj) {
  if (!isSafeId(proj?.id)) throw new Error(`Invalid projectId: ${proj?.id}`);
  proj.updatedAt = new Date().toISOString();
  fs.mkdirSync(PROJECTS_DIR, { recursive: true });
  atomicWriteJson(path.join(PROJECTS_DIR, `${proj.id}.json`), proj);
  return proj;
}

// === Antigravity Real Multi-Conversation & Transcript Telemetry Engine ===
function getBrainDirs() {
  const home = os.homedir();
  return [
    path.join(home, ".gemini", "antigravity", "brain"),
    path.join(home, ".gemini", "antigravity-ide", "brain"),
    path.join(home, ".gemini", "antigravity-cli", "brain"),
  ];
}

function findTranscriptPath(conversationId) {
  if (!isSafeId(conversationId)) return null;
  for (const brainDir of getBrainDirs()) {
    const p = path.join(brainDir, conversationId, ".system_generated", "logs", "transcript.jsonl");
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function readConversationTelemetry(conversationId) {
  const tp = findTranscriptPath(conversationId);
  if (!tp) return null;
  try {
    const stat = fs.statSync(tp);
    const maxBytes = 160 * 1024;
    const start = Math.max(0, stat.size - maxBytes);
    const fd = fs.openSync(tp, "r");
    let raw = "";
    try {
      const buf = Buffer.alloc(stat.size - start);
      fs.readSync(fd, buf, 0, buf.length, start);
      raw = buf.toString("utf8");
    } finally {
      fs.closeSync(fd);
    }
    const lines = raw.split(/\r?\n/);
    if (start > 0) lines.shift(); // drop truncated leading line

    let model = "";
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let stepCount = 0;
    let lastStatus = "";
    let lastEntry = null;
    let latestReply = "";
    const thinkingSteps = [];
    const recentTools = [];

    for (const line of lines) {
      if (!line.trim()) continue;
      let entry;
      try { entry = JSON.parse(line); } catch { continue; }
      lastEntry = entry;
      if (typeof entry.step_index === "number" && entry.step_index + 1 > stepCount) {
        stepCount = entry.step_index + 1;
      }
      if (entry.status) lastStatus = entry.status;
      if (entry.model) model = entry.model;
      if (typeof entry.input_tokens === "number") totalInputTokens += entry.input_tokens;
      if (typeof entry.output_tokens === "number") totalOutputTokens += entry.output_tokens;
      const t = String(entry.created_at || "").slice(11, 19);

      if (typeof entry.thinking === "string" && entry.thinking.trim()) {
        thinkingSteps.unshift({
          step: entry.step_index ?? 0,
          time: t,
          model: entry.model || model,
          text: entry.thinking.trim().slice(0, 700),
        });
      }
      if (Array.isArray(entry.tool_calls)) {
        for (const tc of entry.tool_calls) {
          if (!tc || !tc.name) continue;
          const argPreview = tc.args ? JSON.stringify(tc.args).slice(0, 120) : "";
          recentTools.unshift({
            step: entry.step_index ?? 0,
            time: t,
            name: tc.name,
            summary: argPreview,
          });
        }
      }
      if (entry.source === "MODEL" && entry.type === "PLANNER_RESPONSE" && typeof entry.content === "string" && entry.content.trim()) {
        latestReply = entry.content.trim().slice(0, 6000);
      }
    }

    const ageMs = Date.now() - stat.mtimeMs;
    const lastHasToolCalls = Array.isArray(lastEntry?.tool_calls) && lastEntry.tool_calls.length > 0;
    const isCompleted = Boolean(
      lastEntry &&
      lastEntry.source === "MODEL" &&
      lastEntry.type === "PLANNER_RESPONSE" &&
      lastEntry.status === "DONE" &&
      !lastHasToolCalls &&
      typeof lastEntry.content === "string" &&
      lastEntry.content.trim().length > 0
    );
    const isRecentlyActive = !isCompleted && (lastEntry?.status === "RUNNING" || ageMs < 90000);
    return {
      conversationId,
      model: model || null,
      totalInputTokens,
      totalOutputTokens,
      stepCount,
      thinkingSteps: thinkingSteps.slice(0, 8),
      recentTools: recentTools.slice(0, 10),
      latestReply,
      isCompleted,
      isRecentlyActive,
      updatedAt: new Date(stat.mtimeMs).toISOString(),
    };
  } catch {
    return null;
  }
}

function enrichActorWithConversation(actorObj) {
  if (!actorObj || !actorObj.conversationId) return actorObj;
  const tel = readConversationTelemetry(actorObj.conversationId);
  if (!tel) return actorObj;
  const copy = { ...actorObj, liveTelemetry: tel };
  const actorUpdatedMs = actorObj.updatedAt ? Date.parse(actorObj.updatedAt) : 0;
  const telUpdatedMs = tel.updatedAt ? Date.parse(tel.updatedAt) : 0;
  const explicitlyFinished =
    ["done", "idle", "awaiting_inspection", "blocked"].includes(actorObj.status) &&
    (actorUpdatedMs >= telUpdatedMs - 5000 || !tel.isRecentlyActive || tel.isCompleted);
  const verifiedRunning = hasConversationServiceEnv() && actorObj.runState === "RUN_STATE_RUNNING" && !tel.isCompleted;
  const liveRunning = !explicitlyFinished && !tel.isCompleted && (verifiedRunning || tel.isRecentlyActive);

  if (liveRunning) {
    copy.runState = "RUN_STATE_RUNNING";
    const latestToolName = tel.recentTools[0]?.name || "";
    copy.status = /edit|write|patch/i.test(latestToolName) ? "coding" : "thinking";
    if (latestToolName) copy.currentTask = `${latestToolName} 执行中...`;
  } else {
    copy.runState = "RUN_STATE_IDLE";
    if (copy.status === "thinking" || copy.status === "working" || copy.status === "coding") {
      if (tel.latestReply || tel.isCompleted || !tel.isRecentlyActive) {
        copy.status = "done";
        if (/执行中\.\.\.$/.test(copy.currentTask || "")) {
          copy.currentTask = "✅ 独立对话已完成";
        }
      }
    }
  }
  return copy;
}

function hasConversationServiceEnv() {
  return Boolean(process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN);
}

async function callConversationService(method, body = {}) {
  const lsAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  if (!lsAddr || !csrf) {
    return { ok: false, reason: "ANTIGRAVITY_LS_ADDRESS/ANTIGRAVITY_CSRF_TOKEN not in MCP server env" };
  }
  try {
    const resp = await fetch(`http://${lsAddr}/product.v1.ConversationService/${method}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
        "x-antigravity-csrf-token": csrf,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    const text = await resp.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    if (!resp.ok) return { ok: false, reason: `HTTP ${resp.status}: ${data.message || text.slice(0, 160)}` };
    return { ok: true, data };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

function resolveActorTarget(reg, actor, projectId = null) {
  const pid = projectId || reg.activeProjectId;
  const proj = pid ? loadProject(pid) : null;
  if (actor === "director") return { target: reg.director, proj, label: "🧭 战略总监", agentFile: "strategy-director", defaultModel: "pro", isGlobal: true };
  if (actor === "neon" || actor === "hajimi") return { target: reg.hajimiVp, proj, label: "🦺 包工头一号 · 氖喵", agentFile: "hajimi-vp", defaultModel: "pro", isGlobal: true };
  if (actor === "carbon") return { target: reg.carbonQa, proj, label: "🔍 首席质检官 · 碳喵", agentFile: "carbon-qa", defaultModel: "pro", isGlobal: true };
  if (actor === "docControl") return { target: reg.docControl, proj, label: "🗂️ 2F 文控专员", agentFile: "doc-control", defaultModel: "flash", isGlobal: true };
  if (proj) {
    const dept = (proj.departments || []).find((d) => d.id === actor);
    if (dept) return { target: dept, proj, label: `${dept.icon || "🧑‍💼"} ${dept.roleZh}`, agentFile: dept.agent || "project-director", defaultModel: dept.tier || "pro", isGlobal: false };
    const contractor = (proj.contractors || []).find((c) => c.id === actor);
    if (contractor) return { target: contractor, proj, label: `🦺 ${contractor.label}`, agentFile: "contractor-worker", defaultModel: contractor.modelTier || "flash", isGlobal: false };
  }
  return null;
}

function buildIndependentRolePrompt({ actor, roleLabel, agentFile, project, task, handoffContext = "", fromActor = "" }) {
  let persona = "";
  try {
    const ap = path.join(PLUGIN_ROOT, "agents", `${agentFile}.md`);
    if (fs.existsSync(ap)) persona = fs.readFileSync(ap, "utf8").replace(/^---[\s\S]*?---\s*/, "").trim();
  } catch {}
  const lines = [
    `# [Pixel HQ 独立角色对话] ${roleLabel} (actor: ${actor})`,
    ``,
    `你现在运行在 **Pixel HQ 分布式多对话架构** 下的专属独立对话中，请直接调用模型与工具真正执行本角色任务（不要模拟，直接读真实文件/写代码/输出结论）。`,
  ];
  if (persona) {
    lines.push(``, `## 角色岗位说明书`, persona);
  }
  lines.push(
    ``,
    `## 本次任务上下文`,
    `- **目标项目**：${project ? `${project.title} (projectId: ${project.id})` : "集团级"}`,
    `- **项目物理目录**：${project?.workspacePath || "(未绑定物理路径，请先确认)"}`,
  );
  if (fromActor) lines.push(`- **上游流转来源**：${fromActor}`);
  lines.push(`- **任务目标 / 老板指令**：${task}`);
  if (handoffContext) {
    lines.push(``, `## 上游交接内容与背景`, handoffContext);
  }
  lines.push(
    ``,
    `## 实时同步与下游流转规范（必须执行）`,
    `1. **真实落地**：如果已绑定本地物理目录，请直接读取/分析该目录的真实代码与文档。`,
    `2. **实时回写状态与思考结论**：在关键节点调用 Pixel HQ MCP 工具 \`report_agent_thought(actor: "${actor}"${project ? `, projectId: "${project.id}"` : ""}, status, phase, currentTask, thought)\`（开工 \`start\`/关键发现 \`finding\`/完工 \`complete\`），方便老板在大楼面板实时看到你的进展。`,
    `3. **需要把任务流转给下游角色时**：调用 \`handoff_role_task(projectId: "${project?.id || ""}", fromActor: "${actor}", toActor: "<目标角色ID>", task: "<下游任务>", handoffContext: "<你的核心产出摘要>", model: "pro"|"flash")\`，系统将自动为下游角色开启独立对话继续执行！`,
    `4. **产出登记**：战略总监请额外调用 \`submit_executive_review\`；文控请调用 \`publish_project_doc\`；外包工请调用 \`submit_contractor_work\`。`,
  );
  return lines.join("\n");
}

function buildSnapshot() {
  const reg = ensureRegistry();
  const projects = (reg.projectIds || []).map((id) => loadProject(id)).filter(Boolean).map((p) => ({
    ...p,
    departments: (p.departments || []).map((d) => enrichActorWithConversation(d)),
    contractors: (p.contractors || []).map((c) => enrichActorWithConversation(c)),
  }));
  const bossInbox = [];
  let activeContractors = 0;
  for (const p of projects) {
    if (p.phase === "awaiting_plan_approval") bossInbox.push({ type: "plan_approval", projectId: p.id, floor: p.floor, title: p.title, summary: p.masterPlan?.summary || "" });
    if (p.phase === "awaiting_acceptance") bossInbox.push({ type: "acceptance", projectId: p.id, floor: p.floor, title: p.title, summary: p.deliverySummary?.summary || "" });
    for (const d of p.departments) {
      if (d.status === "blocked") bossInbox.push({ type: "alert", projectId: p.id, floor: p.floor, title: `${p.title} · ${d.roleZh}`, summary: d.currentTask });
    }
    for (const c of p.contractors || []) {
      if (c.status !== "dismissed" && c.status !== "rolled_back") activeContractors++;
      if (c.status === "over_budget") bossInbox.push({ type: "alert", projectId: p.id, floor: p.floor, title: `外包超预算 · ${c.label}`, summary: `${c.toolCalls}/${c.maxToolCalls} 步已中止` });
    }
  }
  const managerProjectCounts = {};
  let totalEstTokens = 0;
  let totalEstCostUsd = 0;
  const byProject = [];
  for (const p of projects) {
    if (p.phase !== "accepted") {
      for (const d of p.departments || []) {
        managerProjectCounts[d.id] = (managerProjectCounts[d.id] || 0) + 1;
      }
    }
    let pTok = 0, pUsd = 0, pRollbacks = 0;
    for (const d of p.departments || []) {
      if (d.liveTelemetry) pTok += (d.liveTelemetry.totalInputTokens || 0) + (d.liveTelemetry.totalOutputTokens || 0);
    }
    for (const c of p.contractors || []) {
      const liveTok = c.liveTelemetry ? (c.liveTelemetry.totalInputTokens || 0) + (c.liveTelemetry.totalOutputTokens || 0) : 0;
      const tok = liveTok || c.estTokens || (c.toolCalls || 0) * 1800;
      const usd = c.estCostUsd || Number(((c.toolCalls || 0) * 0.002).toFixed(4));
      pTok += tok; pUsd += usd;
      if (c.status === "rolled_back") pRollbacks++;
    }
    totalEstTokens += pTok;
    totalEstCostUsd += pUsd;
    byProject.push({ projectId: p.id, floor: p.floor, title: p.title, workspacePath: p.workspacePath || "(未绑定目录)", estTokens: pTok, estCostUsd: Number(pUsd.toFixed(4)), rollbacks: pRollbacks });
  }
  const finance = { totalEstTokens, totalEstCostUsd: Number(totalEstCostUsd.toFixed(4)), headcountSaved: reg.stats?.totalDismissedContractors || 0, byProject };
  const enrichedRuns = (reg.workflowRuns || []).map((run) => ({
    ...run,
    tasks: (run.tasks || []).map((t) => {
      const tel = t.conversationId ? readConversationTelemetry(t.conversationId) : null;
      return tel ? { ...t, liveTelemetry: tel } : t;
    }),
  }));
  for (const run of enrichedRuns) {
    for (const t of run.tasks || []) {
      if (t.status === "awaiting_gate") {
        bossInbox.push({ type: "workflow_gate", runId: run.id, taskId: t.id, projectId: run.projectId, title: `🚪 闸门放行 · [${run.id}/${t.id}] ${t.title}`, summary: `待放行角色：${t.actorLabel || t.actor} (${t.model})` });
      } else if (t.status === "asking_boss" && t.pendingQuestion) {
        bossInbox.push({ type: "workflow_question", runId: run.id, taskId: t.id, projectId: run.projectId, title: `❓ 角色请示 · [${run.id}/${t.id}] ${t.actorLabel || t.actor}`, summary: t.pendingQuestion.question, options: t.pendingQuestion.options || [] });
      }
    }
  }
  const directorSnap = enrichActorWithConversation(reg.director);
  const enrichedExecutiveReviews = (reg.executiveReviews || []).map((r, idx) => {
    const fullReport = r.fullReport || (idx === 0 && directorSnap?.liveTelemetry?.latestReply ? directorSnap.liveTelemetry.latestReply : "");
    return { ...r, fullReport };
  });
  for (const r of enrichedExecutiveReviews) {
    if (r.bossStatus === "unread") {
      bossInbox.unshift({
        type: "executive_report",
        reviewId: r.id,
        projectId: r.projectId || reg.activeProjectId || null,
        title: `🧭 战略总监最终报告 · ${r.id}`,
        headline: r.headline,
        summary: r.directive,
        routedTo: r.routedTo || "pending",
      });
    }
  }
  return {
    ...reg,
    executiveReviews: enrichedExecutiveReviews,
    workflowRuns: enrichedRuns,
    hajimiVp: enrichActorWithConversation(reg.hajimiVp),
    carbonQa: enrichActorWithConversation(reg.carbonQa),
    director: directorSnap,
    docControl: enrichActorWithConversation(reg.docControl),
    conversationServiceAvailable: hasConversationServiceEnv(),
    activeContractors,
    managerProjectCounts,
    finance,
    projects,
    bossInbox,
  };
}

function summarizeSnapshot(snap) {
  const lines = [
    `=== Pixel Tower HQ v2.6.0 (${snap.presetMeta?.title || snap.presetId}) ===`,
    `Foreman #1 (${snap.hajimiVp.currentFloor}): [${snap.hajimiVp.status}] ${snap.hajimiVp.currentTask}`,
    `Projects: ${snap.projects.length} | Active Contractors: ${snap.activeContractors} | Dismissed: ${snap.stats?.totalDismissedContractors || 0}`,
  ];
  for (const p of snap.projects) {
    const cLive = (p.contractors || []).filter((c) => c.status !== "dismissed" && c.status !== "rolled_back").length;
    lines.push(`- ${p.floor}F [${p.id}] ${p.title} — ${p.phase} (on-site contractors: ${cLive})`);
  }
  return lines.join("\n");
}

const TOOLS = [
  {
    name: "open_pixel_office",
    description: "Open Pixel Tower HQ interactive skyscraper view with Boss Penthouse, Hajimi Foreman #1 Suite, Multi-Project Floors, and Ephemeral Contractor Zones.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    _meta: {
      ui: { resourceUri: OFFICE_UI_URI },
      "com.google.antigravity/ui": {
        entrypoints: [
          { type: "aux_pane", title: "Pixel Tower HQ" },
          { type: "global", title: "Pixel Tower HQ" },
        ],
      },
    },
  },
  {
    name: "open_pixelhq_file",
    description: "Open Pixel Tower HQ view for a .pixelhq.json configuration file.",
    inputSchema: { type: "object", properties: { file: { type: "object" } } },
    _meta: {
      ui: { resourceUri: OFFICE_UI_URI },
    },
  },
  { name: "get_hq_state", description: "Return complete Pixel Tower HQ state including all projects, contractors, and Boss Inbox.", inputSchema: { type: "object", properties: {}, additionalProperties: false } },
  {
    name: "create_project",
    description: "Create a new isolated project floor in Pixel Tower.",
    inputSchema: { type: "object", required: ["title", "objective"], properties: { projectId: { type: "string" }, title: { type: "string" }, objective: { type: "string" }, workspacePath: { type: "string", description: "Optional real local folder / Git repo root bound to this project floor." } }, additionalProperties: false },
  },
  {
    name: "update_project_workspace",
    description: "Bind or update the real local physical directory / Git repository path of an existing project floor.",
    inputSchema: {
      type: "object",
      required: ["projectId", "workspacePath"],
      properties: {
        projectId: { type: "string" },
        workspacePath: { type: "string", description: "Real local folder / Git repo root bound to this project floor." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "switch_company_preset",
    description: "Switch Pixel Tower company preset and visual theme.",
    inputSchema: { type: "object", required: ["presetId"], properties: { presetId: { type: "string", enum: ["software-studio", "game-studio", "xianxia-sect"] }, theme: { type: "string", enum: ["midnight-hq", "warm-kairo", "xianxia-jade"] } }, additionalProperties: false },
  },
  {
    name: "submit_master_plan",
    description: "Submit a project floor's Master Plan into the Boss's Top-Floor Approval Inbox.",
    inputSchema: {
      type: "object", required: ["projectId", "summary", "assignments", "acceptanceCriteria"],
      properties: {
        projectId: { type: "string" }, summary: { type: "string" },
        assignments: { type: "array", items: { type: "object", required: ["departmentId", "task"], properties: { departmentId: { type: "string", minLength: 1 }, task: { type: "string" } } } },
        acceptanceCriteria: { type: "array", items: { type: "string" } },
      }, additionalProperties: false,
    },
  },
  {
    name: "review_master_plan",
    description: "Boss approves or requests revisions on a project's Master Plan.",
    inputSchema: { type: "object", required: ["projectId", "decision"], properties: { projectId: { type: "string" }, decision: { type: "string", enum: ["approved", "revision_requested"] }, feedback: { type: "string" } }, additionalProperties: false },
  },
  {
    name: "hire_contractor",
    description: "Hire an ephemeral hardhat contractor onto a project floor under a strict Work Order Contract (allowedPaths whitelist + maxToolCalls budget cap).",
    inputSchema: {
      type: "object",
      required: ["projectId", "departmentId", "label", "task"],
      properties: {
        projectId: { type: "string" },
        departmentId: { type: "string", minLength: 1, description: "Department or custom Project Lead ID on the floor." },
        contractorId: { type: "string" },
        sessionId: { type: "string" },
        label: { type: "string", description: "Short contractor tag (e.g. '外包前端#1', '散修阵师')." },
        task: { type: "string" },
        allowedPaths: { type: "array", items: { type: "string" }, description: "File/folder path whitelist enforced by PreToolUse hook." },
        maxToolCalls: { type: "number", minimum: 1, maximum: 100 },
        modelTier: { type: "string", enum: ["flash_lite", "flash", "pro"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "submit_contractor_work",
    description: "Contractor submits finished deliverables for Hajimi Corps Client Lead inspection (escrow gate before dismissal).",
    inputSchema: {
      type: "object",
      required: ["projectId", "contractorId", "summary"],
      properties: {
        projectId: { type: "string" },
        contractorId: { type: "string" },
        summary: { type: "string" },
        modifiedFiles: { type: "array", items: { type: "string" } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "inspect_and_dismiss_contractor",
    description: "Hajimi Corps Client Lead or Foreman #1 inspects contractor work: 'ok' cashes out and dismisses the contractor (zero headcount left); 'rework' sends them back.",
    inputSchema: {
      type: "object",
      required: ["projectId", "contractorId", "verdict"],
      properties: {
        projectId: { type: "string" },
        contractorId: { type: "string" },
        verdict: { type: "string", enum: ["ok", "rework"] },
        feedback: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "rollback_contractor",
    description: "Blackbox emergency rollback: revert a contractor's modified files back to their pre-hire Git checkpoint and terminate the contractor.",
    inputSchema: {
      type: "object",
      required: ["projectId", "contractorId"],
      properties: {
        projectId: { type: "string" },
        contractorId: { type: "string" },
        reason: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "update_department_thread",
    description: "Update a Client Lead's status, progress, log, and modified files.",
    inputSchema: {
      type: "object", required: ["projectId", "departmentId", "status", "currentTask"],
      properties: {
        projectId: { type: "string" }, departmentId: { type: "string", minLength: 1 },
        status: { type: "string", enum: ["idle", "planning", "thinking", "coding", "working", "meeting", "reviewing", "blocked", "done"] },
        currentTask: { type: "string" }, progress: { type: "number", minimum: 0, maximum: 100 },
        log: { type: "string" }, modifiedFiles: { type: "array", items: { type: "string" } },
      }, additionalProperties: false,
    },
  },
  {
    name: "submit_for_acceptance",
    description: "Submit a project floor's verified deliverables to the Boss's Top-Floor Approval Inbox.",
    inputSchema: { type: "object", required: ["projectId", "summary"], properties: { projectId: { type: "string" }, summary: { type: "string" }, highlights: { type: "array", items: { type: "string" } }, modifiedFiles: { type: "array", items: { type: "string" } } }, additionalProperties: false },
  },
  {
    name: "sign_off_acceptance",
    description: "Boss accepts final delivery (triggers fireworks & moves project to 1F Maintenance Server Room) or requests rework.",
    inputSchema: { type: "object", required: ["projectId", "verdict"], properties: { projectId: { type: "string" }, verdict: { type: "string", enum: ["accepted", "rework"] }, notes: { type: "string" } }, additionalProperties: false },
  },
  {
    name: "submit_daily_report",
    description: "Submit a per-project Daily Report to the Top-Floor Conference Room with Carbon-Cat QA risk annotation.",
    inputSchema: {
      type: "object",
      required: ["projectId", "completed", "tomorrowPlan"],
      properties: {
        projectId: { type: "string" },
        date: { type: "string" },
        author: { type: "string" },
        completed: { type: "array", items: { type: "string" } },
        inProgress: { type: "array", items: { type: "string" } },
        tomorrowPlan: { type: "array", items: { type: "string" } },
        blockers: { type: "array", items: { type: "string" } },
        carbonQaNote: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "review_daily_report",
    description: "Boss marks a project's Daily Report as read or urgent.",
    inputSchema: {
      type: "object",
      required: ["projectId", "reportId", "bossStatus"],
      properties: {
        projectId: { type: "string" },
        reportId: { type: "string" },
        bossStatus: { type: "string", enum: ["read", "urgent", "unread"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "add_requirement",
    description: "Add or update a requirement item in a project's Workbench Requirements Backlog & Gantt timeline.",
    inputSchema: {
      type: "object",
      required: ["projectId", "title"],
      properties: {
        projectId: { type: "string" },
        title: { type: "string" },
        priority: { type: "string", enum: ["P0", "P1", "P2"] },
        status: { type: "string", enum: ["backlog", "in_progress", "done", "rework"] },
        owner: { type: "string" },
        version: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "report_bug_hotfix",
    description: "Log a production bug or maintenance hotfix ticket on a project (especially 1F Server Room projects).",
    inputSchema: {
      type: "object",
      required: ["projectId", "title"],
      properties: {
        projectId: { type: "string" },
        title: { type: "string" },
        severity: { type: "string", enum: ["critical", "high", "medium", "low"] },
        status: { type: "string", enum: ["open", "hotfixing", "fixed"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "move_to_maintenance",
    description: "Move a shipped project into the 1F Maintenance Server Room as a live green-LED server rack.",
    inputSchema: {
      type: "object",
      required: ["projectId"],
      properties: {
        projectId: { type: "string" },
        version: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "submit_for_qa",
    description: "Submit a completed requirement to the Independent QA Testing Department queue.",
    inputSchema: {
      type: "object",
      required: ["projectId", "reqId", "title"],
      properties: {
        projectId: { type: "string" },
        reqId: { type: "string" },
        title: { type: "string" },
        submittedBy: { type: "string" },
        files: { type: "array", items: { type: "string" } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "submit_qa_report",
    description: "Independent QA Testing Department submits its 4-step SOP test report to Neon-Cat & Carbon-Cat.",
    inputSchema: {
      type: "object",
      required: ["projectId", "qaItemId", "verdict", "summary"],
      properties: {
        projectId: { type: "string" },
        qaItemId: { type: "string" },
        verdict: { type: "string", enum: ["passed", "failed"] },
        checks: { type: "object" },
        summary: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "dual_cat_review_to_acceptance",
    description: "Neon-Cat & Carbon-Cat review a QA-passed item and write it into the Boss Acceptance Checklist.",
    inputSchema: {
      type: "object",
      required: ["projectId", "qaItemId", "decision"],
      properties: {
        projectId: { type: "string" },
        qaItemId: { type: "string" },
        decision: { type: "string", enum: ["approve_to_boss", "return_to_qa"] },
        neonNote: { type: "string" },
        carbonNote: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "sign_off_acceptance_item",
    description: "Boss signs off a verified requirement in the Acceptance Checklist.",
    inputSchema: {
      type: "object",
      required: ["projectId", "acceptanceId", "verdict"],
      properties: {
        projectId: { type: "string" },
        acceptanceId: { type: "string" },
        verdict: { type: "string", enum: ["accepted", "rework"] },
        notes: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "submit_executive_review",
    description: "Strategy Director posts a high-level Boss-perspective executive review defining strategic focus, north-star KPIs, and portfolio direction (delivers to Boss Inbox and unlocks Director head routing options).",
    inputSchema: {
      type: "object",
      required: ["headline", "bossFocusMetrics", "directive"],
      properties: {
        projectId: { type: "string" },
        headline: { type: "string" },
        bossFocusMetrics: { type: "array", items: { type: "string" } },
        directive: { type: "string" },
        portfolioCalls: { type: "array", items: { type: "string" } },
        fullReport: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "review_executive_report",
    description: "Deliver a Strategy Director executive report to the Boss Approval Inbox, mark it as read/approved by Boss, or record forwarding to a Project Lead.",
    inputSchema: {
      type: "object",
      required: ["action"],
      properties: {
        reviewId: { type: "string" },
        action: { type: "string", enum: ["deliver_to_boss", "mark_read", "forward_to_lead"] },
        routedTo: { type: "string" },
        bossNotes: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "publish_project_doc",
    description: "2F Document Control Specialist writes, versions, and registers a project document into the Workbench Docs Archive.",
    inputSchema: {
      type: "object",
      required: ["projectId", "title", "category"],
      properties: {
        projectId: { type: "string" },
        title: { type: "string" },
        category: { type: "string", enum: ["PRD", "API", "SOP", "Changelog", "Minutes", "Guide"] },
        version: { type: "string" },
        path: { type: "string" },
        summary: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "convene_all_hands_meeting",
    description: "Convene a custom-invite 3F meeting: pull any chosen attendees (Strategy Director, Project Leads, QA, Doc Control, Neon/Carbon) into the 3F Conference Room, discuss the Boss's goal/tasks, record Meeting Minutes, and optionally keep the meeting open until dismiss_meeting_and_dispatch.",
    inputSchema: {
      type: "object",
      required: ["goal"],
      properties: {
        goal: { type: "string" },
        projectId: { type: "string" },
        attendees: { type: "array", items: { type: "string" } },
        discussion: { type: "array", items: { type: "object" } },
        conclusion: { type: "string" },
        minutes: { type: "string" },
        actionItems: {
          type: "array",
          items: {
            type: "object",
            properties: {
              departmentId: { type: "string" },
              assignee: { type: "string" },
              task: { type: "string" },
            },
          },
        },
        keepOpen: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "dismiss_meeting_and_dispatch",
    description: "Conclude the active 3F meeting, archive Meeting Minutes to 2F Doc Control, send invited attendees back to their workstations, and dispatch each attendee's agreed action item so they start working immediately.",
    inputSchema: {
      type: "object",
      properties: {
        meetingId: { type: "string" },
        projectId: { type: "string" },
        conclusion: { type: "string" },
        minutes: { type: "string" },
        archiveMinutes: { type: "boolean" },
        actionItems: {
          type: "array",
          items: {
            type: "object",
            required: ["task"],
            properties: {
              departmentId: { type: "string" },
              assignee: { type: "string" },
              task: { type: "string" },
            },
          },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "report_agent_thought",
    description: "Stream a real AI agent's live working status, current step, and reasoning/thinking logic into Pixel Tower HQ so the Boss can watch live progress in the UI.",
    inputSchema: {
      type: "object",
      required: ["actor", "status", "thought"],
      properties: {
        actor: { type: "string", description: "Role ID: 'director', 'neon', 'carbon', 'docControl', a departmentId (e.g. 'product', 'architect', 'lead-xxx'), or a contractorId." },
        projectId: { type: "string", description: "Required when actor is a departmentId or contractorId." },
        status: { type: "string", enum: ["idle", "planning", "thinking", "coding", "working", "reviewing", "blocked", "done"] },
        currentTask: { type: "string", description: "Short headline shown on the floating pixel task scroll." },
        thought: { type: "string", description: "Detailed reasoning, code findings, or step-by-step thinking summary shown in the Inspector." },
        phase: { type: "string", enum: ["start", "progress", "finding", "complete", "error"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "bind_actor_conversation",
    description: "Bind a real independent Antigravity conversationId to a Pixel HQ role so Pixel HQ tracks its live runState, real model thinking, tool calls, and token usage.",
    inputSchema: {
      type: "object",
      required: ["actor", "conversationId"],
      properties: {
        actor: { type: "string" },
        projectId: { type: "string" },
        conversationId: { type: "string" },
        model: { type: "string" },
        task: { type: "string" },
        title: { type: "string" },
        fromActor: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "dispatch_role_task",
    description: "Launch a real independent Antigravity conversation for a specific Pixel HQ role with chosen model tier ('pro', 'flash', 'flash_lite') to execute a task and bind its conversationId.",
    inputSchema: {
      type: "object",
      required: ["actor", "task"],
      properties: {
        actor: { type: "string", description: "Role ID: 'director', 'neon', 'carbon', 'docControl', a departmentId, or a contractorId." },
        projectId: { type: "string" },
        task: { type: "string" },
        model: { type: "string", enum: ["pro", "flash", "flash_lite"] },
        handoffContext: { type: "string" },
        fromActor: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "handoff_role_task",
    description: "Route a task and upstream deliverables/context from one role's conversation to a downstream role's independent conversation (e.g. director -> architect -> contractor).",
    inputSchema: {
      type: "object",
      required: ["fromActor", "toActor", "task"],
      properties: {
        projectId: { type: "string" },
        fromActor: { type: "string" },
        toActor: { type: "string" },
        task: { type: "string" },
        handoffContext: { type: "string" },
        model: { type: "string", enum: ["pro", "flash", "flash_lite"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "sync_agent_conversations",
    description: "Poll live runState (RUN_STATE_RUNNING / RUN_STATE_IDLE) and latest transcript thinking/tool calls for all bound per-role conversations.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "create_workflow_run",
    description: "Create and launch an Orca-style multi-role Task DAG business workflow run. Root nodes auto-spawn real independent role conversations in parallel; downstream nodes auto-trigger as dependencies complete or pause at Boss Decision Gates.",
    inputSchema: {
      type: "object",
      required: ["projectId", "title", "tasks"],
      properties: {
        projectId: { type: "string" },
        title: { type: "string" },
        goal: { type: "string" },
        autoStart: { type: "boolean" },
        tasks: {
          type: "array",
          items: {
            type: "object",
            required: ["id", "title", "actor", "spec"],
            properties: {
              id: { type: "string" },
              title: { type: "string" },
              actor: { type: "string" },
              model: { type: "string", enum: ["pro", "flash", "flash_lite"] },
              spec: { type: "string" },
              dependsOn: { type: "array", items: { type: "string" } },
              requireGate: { type: "boolean" },
            },
          },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "complete_workflow_task",
    description: "Worker role settles its assigned DAG task with deliverable & evidence, automatically unblocking and spawning downstream role conversations in the workflow.",
    inputSchema: {
      type: "object",
      required: ["runId", "taskId", "outcome", "deliverable"],
      properties: {
        runId: { type: "string" },
        taskId: { type: "string" },
        outcome: { type: "string", enum: ["succeeded", "failed"] },
        deliverable: { type: "string" },
        artifacts: { type: "array", items: { type: "string" } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "approve_workflow_gate",
    description: "Boss approves or rejects a DAG task waiting at a Decision Gate (or retries a failed/pending task), immediately launching its independent role conversation.",
    inputSchema: {
      type: "object",
      required: ["runId", "taskId", "decision"],
      properties: {
        runId: { type: "string" },
        taskId: { type: "string" },
        decision: { type: "string", enum: ["approve", "reject", "retry"] },
        notes: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "worker_ask_boss",
    description: "A worker role pauses its DAG task to ask the Boss a blocking decision question (shown in the Boss Approval Inbox & DAG Board).",
    inputSchema: {
      type: "object",
      required: ["runId", "taskId", "actor", "question"],
      properties: {
        runId: { type: "string" },
        taskId: { type: "string" },
        actor: { type: "string" },
        question: { type: "string" },
        options: { type: "array", items: { type: "string" } },
      },
      additionalProperties: false,
    },
  },
  {
    name: "reply_worker_question",
    description: "Boss replies to a worker role's blocking question and resumes execution with the Boss's decision.",
    inputSchema: {
      type: "object",
      required: ["runId", "taskId", "answer"],
      properties: {
        runId: { type: "string" },
        taskId: { type: "string" },
        answer: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "manage_department_roster",
    description: "Hire a new Project Lead, dismiss an existing Project Lead, or update a lead's task on a project floor.",
    inputSchema: {
      type: "object",
      required: ["projectId", "action"],
      properties: {
        projectId: { type: "string" },
        action: { type: "string", enum: ["hire", "dismiss", "update_task"] },
        departmentId: { type: "string" },
        roleZh: { type: "string" },
        icon: { type: "string" },
        rig: { type: "string", enum: ["mac", "rtx5090"] },
        task: { type: "string" },
      },
      additionalProperties: false,
    },
  },
];

async function handleToolCall(name, toolArgs = {}) {
  try {
    if (name === "dispatch_role_task" || name === "handoff_role_task") {
      return await handleAsyncRoleDispatch(name, toolArgs);
    }
    if (name === "sync_agent_conversations") {
      return await handleSyncConversations();
    }
    if (name === "create_workflow_run") {
      return await handleCreateWorkflowRun(toolArgs);
    }
    if (name === "complete_workflow_task") {
      return await handleCompleteWorkflowTask(toolArgs);
    }
    if (name === "approve_workflow_gate") {
      return await handleApproveWorkflowGate(toolArgs);
    }
    if (name === "reply_worker_question") {
      return await handleReplyWorkerQuestion(toolArgs);
    }
    return withDataLock(() => handleToolCallLocked(name, toolArgs));
  } catch (err) {
    return { isError: true, content: [{ type: "text", text: `Pixel HQ tool error (${name}): ${err.message}` }] };
  }
}

function detectDagCycle(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const state = new Map(); // 1=visiting, 2=visited
  const dfs = (id) => {
    const s = state.get(id) || 0;
    if (s === 1) return true;
    if (s === 2) return false;
    state.set(id, 1);
    const t = byId.get(id);
    for (const dep of t?.dependsOn || []) {
      if (!byId.has(dep)) throw new Error(`Unknown dependency "${dep}" on task "${id}"`);
      if (dfs(dep)) return true;
    }
    state.set(id, 2);
    return false;
  };
  for (const t of tasks) if (dfs(t.id)) return true;
  return false;
}

function buildWorkflowWorkerPrompt({ run, task, proj, resolved, upstreamSummary, bossAnswer = "" }) {
  const base = buildIndependentRolePrompt({
    actor: task.actor,
    roleLabel: resolved.label,
    agentFile: resolved.agentFile,
    project: proj,
    task: `[${run.id} / ${task.id}] ${task.title}\n${task.spec}`,
    handoffContext: upstreamSummary,
    fromActor: (task.dependsOn || []).length > 0 ? `DAG 上游 (${task.dependsOn.join(", ")})` : "老板业务编排启动",
  });
  const extra = [
    ``,
    `## Orca 风格编排工单协议（必须严格遵守）`,
    `- **Run ID**: \`${run.id}\` | **Task ID**: \`${task.id}\` | **你的角色**: \`${task.actor}\``,
    `- **如遇需要老板拍板的阻塞问题**：调用 \`worker_ask_boss(runId: "${run.id}", taskId: "${task.id}", actor: "${task.actor}", question: "...", options: ["选项A", "选项B"])\` 后结束本轮等待老板回复。`,
    `- **完成任务后（触发下游自动流转）**：必须调用 \`complete_workflow_task(runId: "${run.id}", taskId: "${task.id}", outcome: "succeeded", deliverable: "<给下游角色和老板的核心产出与证据摘要>", artifacts: ["修改或产出的文件路径"])\`！引擎将自动把你的 \`deliverable\` 注入下游角色并拉起下游独立对话！`,
  ];
  if (bossAnswer) {
    extra.push(``, `## 👑 老板对你提问的最新批复`, bossAnswer);
  }
  return base + "\n" + extra.join("\n");
}

async function launchWorkflowTaskNode(runId, taskId, bossAnswer = "") {
  const prep = withDataLock(() => {
    const reg = ensureRegistry();
    const run = (reg.workflowRuns || []).find((r) => r.id === runId);
    if (!run) return { error: `Workflow run not found: ${runId}` };
    const task = (run.tasks || []).find((t) => t.id === taskId);
    if (!task) return { error: `Task ${taskId} not found in ${runId}` };
    const resolved = resolveActorTarget(reg, task.actor, run.projectId);
    if (!resolved) return { error: `Unknown actor "${task.actor}" for task ${taskId}` };

    const upstreamBlocks = [];
    for (const depId of task.dependsOn || []) {
      const dep = run.tasks.find((x) => x.id === depId);
      if (dep) {
        upstreamBlocks.push(`### 上游 [${dep.id}] ${dep.title} (${dep.actorLabel || dep.actor})\n${dep.deliverable || "(无摘要)"}`);
      }
    }
    const upstreamSummary = upstreamBlocks.join("\n\n");
    const model = task.model || resolved.defaultModel || "pro";
    const title = `[${resolved.proj ? resolved.proj.title : "PixelHQ"} ${run.id}/${task.id}] ${resolved.label}: ${task.title.slice(0, 20)}`;
    const prompt = buildWorkflowWorkerPrompt({ run, task, proj: resolved.proj, resolved, upstreamSummary, bossAnswer });
    return { run, task, resolved, model, title, prompt, projectId: resolved.proj?.id || null };
  });
  if (prep.error) return { error: prep.error };

  let spawnedConvId = null;
  let spawnedVia = "needs_ui_new_conversation";
  if (hasConversationServiceEnv()) {
    const createBody = {
      title: prep.title,
      model: prep.model,
      tags: ["pixel-hq", "workflow", runId, taskId, prep.task.actor],
      prompt: [{ text: prep.prompt }],
    };
    if (process.env.ANTIGRAVITY_PROJECT_ID && process.env.ANTIGRAVITY_PROJECT_ID !== "outside-of-project") {
      createBody.projectId = process.env.ANTIGRAVITY_PROJECT_ID;
    }
    const res = await callConversationService("CreateConversation", createBody);
    if (res.ok && res.data?.conversation?.id) {
      spawnedConvId = res.data.conversation.id;
      spawnedVia = "conversation_service";
    }
  }

  withDataLock(() => {
    const reg = ensureRegistry();
    const now = new Date().toISOString();
    const ts = now.slice(11, 19);
    const run = (reg.workflowRuns || []).find((r) => r.id === runId);
    const task = run?.tasks?.find((t) => t.id === taskId);
    if (task) {
      task.status = "running";
      task.startedAt = now;
      task.pendingQuestion = null;
      if (spawnedConvId) task.conversationId = spawnedConvId;
    }
    const resolved = resolveActorTarget(reg, prep.task.actor, prep.projectId);
    if (resolved) {
      const target = resolved.target;
      target.status = "thinking";
      target.modelTier = prep.model;
      target.currentTask = `[${runId}/${taskId}] ${prep.task.title.slice(0, 18)}`;
      if (spawnedConvId) {
        target.conversationId = spawnedConvId;
        target.runState = "RUN_STATE_RUNNING";
      }
      target.logs = target.logs || [];
      target.logs.unshift(`[${ts}] ⚡ 编排接单 [${runId}/${taskId}] ${prep.task.title}`);
      if (!resolved.isGlobal && resolved.proj) saveProject(resolved.proj);
    }
    saveRegistry(reg);
  });

  return {
    runId,
    taskId,
    actor: prep.task.actor,
    actorLabel: prep.resolved.label,
    projectId: prep.projectId,
    model: prep.model,
    title: prep.title,
    prompt: prep.prompt,
    spawnedVia,
    conversationId: spawnedConvId,
  };
}

async function advanceWorkflowRun(runId) {
  // Find all pending tasks whose dependencies are all done
  const readyPlan = withDataLock(() => {
    const reg = ensureRegistry();
    const run = (reg.workflowRuns || []).find((r) => r.id === runId);
    if (!run) return { toLaunch: [], gated: [], allDone: false };
    const byId = new Map((run.tasks || []).map((t) => [t.id, t]));
    const toLaunch = [];
    const gated = [];
    for (const t of run.tasks || []) {
      if (t.status !== "pending") continue;
      const depsOk = (t.dependsOn || []).every((depId) => byId.get(depId)?.status === "done");
      if (!depsOk) continue;
      if (t.requireGate && !t.gateApproved) {
        t.status = "awaiting_gate";
        gated.push(t.id);
      } else {
        toLaunch.push(t.id);
      }
    }
    const allDone = (run.tasks || []).length > 0 && run.tasks.every((t) => t.status === "done");
    const anyFailed = (run.tasks || []).some((t) => t.status === "failed");
    run.status = allDone ? "completed" : anyFailed ? "attention" : gated.length > 0 ? "awaiting_gate" : "running";
    run.updatedAt = new Date().toISOString();
    saveRegistry(reg);
    return { toLaunch, gated, allDone };
  });

  const launched = [];
  for (const tid of readyPlan.toLaunch) {
    const r = await launchWorkflowTaskNode(runId, tid);
    if (!r.error) launched.push(r);
  }
  return { launched, gated: readyPlan.gated, allDone: readyPlan.allDone };
}

async function handleCreateWorkflowRun(toolArgs = {}) {
  const created = withDataLock(() => {
    const reg = ensureRegistry();
    const proj = loadProject(toolArgs.projectId);
    if (!proj) return { error: `Project not found: ${toolArgs.projectId}` };
    const rawTasks = Array.isArray(toolArgs.tasks) ? toolArgs.tasks : [];
    if (rawTasks.length === 0) return { error: "Workflow run requires at least 1 task node." };
    const seen = new Set();
    const normTasks = rawTasks.map((t, idx) => {
      const id = String(t.id || `T${idx + 1}`).trim();
      if (!isSafeId(id)) throw new Error(`Invalid task id: ${id}`);
      if (seen.has(id)) throw new Error(`Duplicate task id: ${id}`);
      seen.add(id);
      const resolved = resolveActorTarget(reg, t.actor, proj.id);
      if (!resolved) throw new Error(`Unknown actor "${t.actor}" on task ${id}`);
      return {
        id,
        title: String(t.title || "").trim(),
        actor: t.actor,
        actorLabel: resolved.label,
        model: t.model || resolved.defaultModel || "pro",
        spec: String(t.spec || "").trim(),
        dependsOn: Array.isArray(t.dependsOn) ? t.dependsOn : [],
        requireGate: Boolean(t.requireGate),
        gateApproved: false,
        status: "pending",
        conversationId: null,
        deliverable: "",
        artifacts: [],
        pendingQuestion: null,
      };
    });
    if (detectDagCycle(normTasks)) return { error: "Task DAG contains a dependency cycle!" };

    reg.workflowRuns = reg.workflowRuns || [];
    const now = new Date().toISOString();
    const runId = `WF-${String(reg.workflowRuns.length + 1).padStart(3, "0")}`;
    const run = {
      id: runId,
      projectId: proj.id,
      projectTitle: proj.title,
      workspacePath: proj.workspacePath || "",
      title: String(toolArgs.title || "业务编排流水线").trim(),
      goal: String(toolArgs.goal || toolArgs.title || "").trim(),
      status: "running",
      tasks: normTasks,
      createdAt: now,
      updatedAt: now,
    };
    reg.workflowRuns.unshift(run);
    reg.workflowRuns = reg.workflowRuns.slice(0, 30);
    saveRegistry(reg);
    return { run };
  });
  if (created.error) return { isError: true, content: [{ type: "text", text: created.error }] };

  const adv = toolArgs.autoStart === false ? { launched: [], gated: [], allDone: false } : await advanceWorkflowRun(created.run.id);
  const snap = withDataLock(() => buildSnapshot());
  const pendingUiSpawns = adv.launched.filter((x) => x.spawnedVia === "needs_ui_new_conversation");
  return {
    content: [{
      type: "text",
      text: `Created Workflow Run ${created.run.id} (${created.run.tasks.length} DAG nodes). Auto-launched ${adv.launched.length} root role conversations (${adv.gated.length} waiting at Boss gate).`,
    }],
    structuredContent: { ...snap, workflowEvent: { runId: created.run.id, launched: adv.launched, gated: adv.gated, pendingUiSpawns } },
  };
}

async function handleCompleteWorkflowTask(toolArgs = {}) {
  const settled = withDataLock(() => {
    const reg = ensureRegistry();
    const now = new Date().toISOString();
    const ts = now.slice(11, 19);
    const run = (reg.workflowRuns || []).find((r) => r.id === toolArgs.runId);
    if (!run) return { error: `Workflow run not found: ${toolArgs.runId}` };
    const task = (run.tasks || []).find((t) => t.id === toolArgs.taskId);
    if (!task) return { error: `Task ${toolArgs.taskId} not found in ${toolArgs.runId}` };
    task.status = toolArgs.outcome === "succeeded" ? "done" : "failed";
    task.deliverable = String(toolArgs.deliverable || "").trim();
    task.artifacts = Array.isArray(toolArgs.artifacts) ? toolArgs.artifacts : [];
    task.completedAt = now;
    task.pendingQuestion = null;

    const resolved = resolveActorTarget(reg, task.actor, run.projectId);
    if (resolved) {
      resolved.target.status = toolArgs.outcome === "succeeded" ? "done" : "blocked";
      resolved.target.runState = "RUN_STATE_IDLE";
      resolved.target.updatedAt = now;
      resolved.target.currentTask = `${toolArgs.outcome === "succeeded" ? "✅" : "❌"} [${run.id}/${task.id}] ${task.title.slice(0, 14)}`;
      resolved.target.logs = resolved.target.logs || [];
      resolved.target.logs.unshift(`[${ts}] ${toolArgs.outcome === "succeeded" ? "✅ 交活" : "❌ 失败"} [${run.id}/${task.id}]：${task.deliverable.slice(0, 80)}`);
      if (!resolved.isGlobal && resolved.proj) saveProject(resolved.proj);
    }
    saveRegistry(reg);
    return { run, task };
  });
  if (settled.error) return { isError: true, content: [{ type: "text", text: settled.error }] };

  const adv = toolArgs.outcome === "succeeded" ? await advanceWorkflowRun(toolArgs.runId) : { launched: [], gated: [], allDone: false };
  const snap = withDataLock(() => buildSnapshot());
  const pendingUiSpawns = adv.launched.filter((x) => x.spawnedVia === "needs_ui_new_conversation");
  return {
    content: [{
      type: "text",
      text: `Settled ${toolArgs.runId}/${toolArgs.taskId} (${toolArgs.outcome}). Downstream auto-launched: ${adv.launched.length}, waiting at Boss Gate: ${adv.gated.length}.`,
    }],
    structuredContent: { ...snap, workflowEvent: { runId: toolArgs.runId, launched: adv.launched, gated: adv.gated, pendingUiSpawns } },
  };
}

async function handleApproveWorkflowGate(toolArgs = {}) {
  const updated = withDataLock(() => {
    const reg = ensureRegistry();
    const run = (reg.workflowRuns || []).find((r) => r.id === toolArgs.runId);
    if (!run) return { error: `Workflow run not found: ${toolArgs.runId}` };
    const task = (run.tasks || []).find((t) => t.id === toolArgs.taskId);
    if (!task) return { error: `Task ${toolArgs.taskId} not found in ${toolArgs.runId}` };
    if (toolArgs.decision === "reject") {
      task.status = "failed";
      task.deliverable = `老板驳回放行：${toolArgs.notes || "终止执行"}`;
      run.status = "attention";
      saveRegistry(reg);
      return { launch: false };
    }
    task.gateApproved = true;
    task.status = "pending";
    if (toolArgs.notes) task.spec = `${task.spec}\n\n[老板放行批注] ${toolArgs.notes}`;
    saveRegistry(reg);
    return { launch: true };
  });
  if (updated.error) return { isError: true, content: [{ type: "text", text: updated.error }] };

  const adv = updated.launch ? await advanceWorkflowRun(toolArgs.runId) : { launched: [], gated: [], allDone: false };
  const snap = withDataLock(() => buildSnapshot());
  const pendingUiSpawns = adv.launched.filter((x) => x.spawnedVia === "needs_ui_new_conversation");
  return {
    content: [{ type: "text", text: `Gate decision (${toolArgs.decision}) applied to ${toolArgs.runId}/${toolArgs.taskId}. Launched ${adv.launched.length} role conversation(s).` }],
    structuredContent: { ...snap, workflowEvent: { runId: toolArgs.runId, launched: adv.launched, gated: adv.gated, pendingUiSpawns } },
  };
}

async function handleReplyWorkerQuestion(toolArgs = {}) {
  const check = withDataLock(() => {
    const reg = ensureRegistry();
    const run = (reg.workflowRuns || []).find((r) => r.id === toolArgs.runId);
    if (!run) return { error: `Workflow run not found: ${toolArgs.runId}` };
    const task = (run.tasks || []).find((t) => t.id === toolArgs.taskId);
    if (!task) return { error: `Task ${toolArgs.taskId} not found in ${toolArgs.runId}` };
    task.bossAnswers = task.bossAnswers || [];
    task.bossAnswers.push({ question: task.pendingQuestion?.question || "", answer: toolArgs.answer, time: new Date().toISOString() });
    task.pendingQuestion = null;
    saveRegistry(reg);
    return { ok: true };
  });
  if (check.error) return { isError: true, content: [{ type: "text", text: check.error }] };

  const launchedNode = await launchWorkflowTaskNode(toolArgs.runId, toolArgs.taskId, String(toolArgs.answer || ""));
  const snap = withDataLock(() => buildSnapshot());
  const pendingUiSpawns = launchedNode.spawnedVia === "needs_ui_new_conversation" ? [launchedNode] : [];
  return {
    content: [{ type: "text", text: `Replied to ${toolArgs.runId}/${toolArgs.taskId} and resumed role execution.` }],
    structuredContent: { ...snap, workflowEvent: { runId: toolArgs.runId, launched: [launchedNode], gated: [], pendingUiSpawns } },
  };
}

async function handleAsyncRoleDispatch(name, toolArgs = {}) {
  const actor = name === "handoff_role_task" ? toolArgs.toActor : toolArgs.actor;
  const fromActor = name === "handoff_role_task" ? toolArgs.fromActor : (toolArgs.fromActor || "boss");
  const task = String(toolArgs.task || "").trim();
  const handoffContext = String(toolArgs.handoffContext || "").trim();

  // Prepare role metadata & prompt under lock
  const prep = withDataLock(() => {
    const reg = ensureRegistry();
    const resolved = resolveActorTarget(reg, actor, toolArgs.projectId);
    if (!resolved) return { error: `Unknown role/actor: ${actor} (projectId: ${toolArgs.projectId || reg.activeProjectId})` };
    const model = toolArgs.model || resolved.defaultModel || "pro";
    const title = `[${resolved.proj ? resolved.proj.title : "PixelHQ"}] ${resolved.label}: ${task.slice(0, 24)}`;
    const prompt = buildIndependentRolePrompt({
      actor,
      roleLabel: resolved.label,
      agentFile: resolved.agentFile,
      project: resolved.proj,
      task,
      handoffContext,
      fromActor,
    });
    return { resolved, model, title, prompt, projectId: resolved.proj?.id || null };
  });

  if (prep.error) return { isError: true, content: [{ type: "text", text: prep.error }] };

  // Try creating a REAL independent Antigravity conversation directly via ConversationService
  let spawnedConvId = null;
  let spawnedVia = "needs_ui_new_conversation";
  let serviceNote = "";
  if (hasConversationServiceEnv()) {
    const createBody = {
      title: prep.title,
      model: prep.model,
      tags: ["pixel-hq", ...(prep.projectId ? [prep.projectId] : []), actor],
      prompt: [{ text: prep.prompt }],
    };
    if (process.env.ANTIGRAVITY_PROJECT_ID && process.env.ANTIGRAVITY_PROJECT_ID !== "outside-of-project") {
      createBody.projectId = process.env.ANTIGRAVITY_PROJECT_ID;
    }
    const res = await callConversationService("CreateConversation", createBody);
    if (res.ok && res.data?.conversation?.id) {
      spawnedConvId = res.data.conversation.id;
      spawnedVia = "conversation_service";
    } else {
      serviceNote = res.reason || "CreateConversation failed";
    }
  }

  // Persist dispatch state & handoff record under lock
  const snap = withDataLock(() => {
    const reg = ensureRegistry();
    const now = new Date().toISOString();
    const ts = now.slice(11, 19);
    const resolved = resolveActorTarget(reg, actor, prep.projectId);
    if (resolved) {
      const t = resolved.target;
      t.status = "thinking";
      t.modelTier = prep.model;
      t.currentTask = task.slice(0, 28);
      if (spawnedConvId) {
        t.conversationId = spawnedConvId;
        t.runState = "RUN_STATE_RUNNING";
        t.conversationHistory = t.conversationHistory || [];
        t.conversationHistory.unshift({ conversationId: spawnedConvId, title: prep.title, model: prep.model, task, createdAt: now });
        t.conversationHistory = t.conversationHistory.slice(0, 10);
      }
      t.thoughts = t.thoughts || [];
      t.thoughts.unshift({
        time: ts,
        isoTime: now,
        phase: "start",
        status: "thinking",
        text: spawnedConvId
          ? `已开启独立角色对话 (${spawnedConvId.slice(0, 8)} · ${prep.model})，开始执行：${task}`
          : `已生成独立角色任务单 (${prep.model})，等待宿主开启独立后台对话：${task}`,
      });
      t.thoughts = t.thoughts.slice(0, 30);
      t.logs = t.logs || [];
      t.logs.unshift(`[${ts}] 🚀 派单 (${fromActor} → ${actor}, model=${prep.model}): ${task}`);
      t.updatedAt = now;
      if (actor === "director") t.brief = task;
      if (!resolved.isGlobal && resolved.proj) saveProject(resolved.proj);
    }
    if (fromActor && fromActor !== "boss") {
      reg.handoffs = reg.handoffs || [];
      reg.handoffs.unshift({
        id: `HO-${String(reg.handoffs.length + 1).padStart(3, "0")}`,
        time: ts,
        projectId: prep.projectId,
        fromActor,
        toActor: actor,
        model: prep.model,
        task,
        conversationId: spawnedConvId,
        createdAt: now,
      });
      reg.handoffs = reg.handoffs.slice(0, 40);
    }
    saveRegistry(reg);
    return buildSnapshot();
  });

  const dispatchMeta = {
    spawnedVia,
    conversationId: spawnedConvId,
    actor,
    projectId: prep.projectId,
    fromActor,
    model: prep.model,
    title: prep.title,
    prompt: prep.prompt,
    serviceNote,
  };
  return {
    content: [{
      type: "text",
      text: spawnedConvId
        ? `Dispatched ${actor} in real independent conversation ${spawnedConvId} (model: ${prep.model}).`
        : `Prepared independent conversation dispatch for ${actor} (model: ${prep.model}). UI or host should spawn a new background conversation and call bind_actor_conversation.`,
    }],
    structuredContent: { ...snap, lastDispatch: dispatchMeta },
  };
}

async function handleSyncConversations() {
  const convMap = withDataLock(() => {
    const reg = ensureRegistry();
    const list = [];
    for (const [actor, obj] of [["director", reg.director], ["neon", reg.hajimiVp], ["carbon", reg.carbonQa], ["docControl", reg.docControl]]) {
      if (obj?.conversationId) list.push({ actor, projectId: null, conversationId: obj.conversationId });
    }
    for (const pid of reg.projectIds || []) {
      const p = loadProject(pid);
      if (!p) continue;
      for (const d of p.departments || []) if (d.conversationId) list.push({ actor: d.id, projectId: p.id, conversationId: d.conversationId });
      for (const c of p.contractors || []) if (c.conversationId) list.push({ actor: c.id, projectId: p.id, conversationId: c.conversationId });
    }
    return list;
  });

  const updates = [];
  if (hasConversationServiceEnv()) {
    for (const item of convMap) {
      const r = await callConversationService("GetConversation", { conversationId: item.conversationId });
      if (r.ok && r.data?.state?.runState) {
        updates.push({ ...item, runState: r.data.state.runState, summary: r.data.state.summary || "" });
      }
    }
  } else {
    for (const item of convMap) {
      const tel = readConversationTelemetry(item.conversationId);
      if (tel && (tel.isCompleted || !tel.isRecentlyActive)) {
        updates.push({ ...item, runState: "RUN_STATE_IDLE", summary: "" });
      }
    }
  }

  const snap = withDataLock(() => {
    if (updates.length > 0) {
      const reg = ensureRegistry();
      const dirtyProjects = new Map();
      for (const u of updates) {
        const resolved = resolveActorTarget(reg, u.actor, u.projectId);
        if (!resolved) continue;
        resolved.target.runState = u.runState;
        if (u.runState === "RUN_STATE_IDLE" && ["thinking", "working", "coding"].includes(resolved.target.status)) {
          resolved.target.status = "done";
        }
        if (!resolved.isGlobal && resolved.proj) dirtyProjects.set(resolved.proj.id, resolved.proj);
      }
      for (const p of dirtyProjects.values()) saveProject(p);
      saveRegistry(reg);
    }
    return buildSnapshot();
  });

  return {
    content: [{ type: "text", text: `Synced ${convMap.length} bound role conversations (${updates.length} via ConversationService).` }],
    structuredContent: snap,
  };
}

function handleToolCallLocked(name, toolArgs = {}) {
  const reg = ensureRegistry();
  const now = new Date().toISOString();
  const ts = now.slice(11, 19);

  if (name === "open_pixel_office" || name === "get_hq_state" || name === "open_pixelhq_file") {
    const snap = buildSnapshot();
    return { content: [{ type: "text", text: summarizeSnapshot(snap) }], structuredContent: snap };
  }

  if (name === "switch_company_preset") {
    const preset = getPreset(toolArgs.presetId);
    reg.presetId = toolArgs.presetId;
    reg.presetMeta = { title: preset.title, bossTitle: preset.bossTitle, vpTitle: preset.vpTitle, warRoomTitle: preset.warRoomTitle };
    reg.theme = toolArgs.theme || (toolArgs.presetId === "xianxia-sect" ? "xianxia-jade" : toolArgs.presetId === "game-studio" ? "warm-kairo" : "midnight-hq");
    saveRegistry(reg);
    for (const pid of reg.projectIds || []) {
      const p = loadProject(pid);
      if (!p) continue;
      for (const d of p.departments) {
        const pd = preset.departments.find((x) => x.id === d.id);
        if (pd) { d.name = pd.name; d.roleZh = pd.roleZh; d.icon = pd.icon; }
      }
      saveProject(p);
    }
    const snap = buildSnapshot();
    return { content: [{ type: "text", text: `Switched Pixel Tower preset to ${reg.presetId}.` }], structuredContent: snap };
  }

  if (name === "create_project") {
    const floor = (reg.projectIds || []).length + 1;
    const pid = toolArgs.projectId || `proj-${floor}f-${Date.now().toString(36).slice(-4)}`;
    if (!isSafeId(pid)) {
      return { isError: true, content: [{ type: "text", text: `Invalid projectId "${pid}". Use only letters, digits, '-' and '_' (max 64 chars).` }] };
    }
    if (loadProject(pid)) {
      return { isError: true, content: [{ type: "text", text: `Project already exists: ${pid}` }] };
    }
    const proj = createProjectLedger(pid, floor, toolArgs.title, toolArgs.objective, reg.presetId);
    proj.workspacePath = String(toolArgs.workspacePath || "").trim();
    saveProject(proj);
    reg.projectIds = [...(reg.projectIds || []), pid];
    reg.activeProjectId = pid;
    reg.hajimiVp.status = "planning";
    reg.hajimiVp.currentFloor = `${floor}F`;
    reg.hajimiVp.currentTask = `新立项 ${floor}F「${toolArgs.title}」，正规划外包工单！`;
    reg.hajimiVp.logs.unshift(`[${ts}] 🏢 加盖 ${floor}F：${toolArgs.title}`);
    saveRegistry(reg);
    const snap = buildSnapshot();
    return { content: [{ type: "text", text: `Created ${floor}F project ${pid}.\n\n${summarizeSnapshot(snap)}` }], structuredContent: snap };
  }

  if (name === "submit_executive_review") {
    reg.executiveReviews = reg.executiveReviews || [];
    const review = {
      id: `EX-${String(reg.executiveReviews.length + 1).padStart(3, "0")}`,
      date: now.slice(0, 10),
      projectId: toolArgs.projectId || reg.activeProjectId || null,
      author: "战略总监",
      headline: toolArgs.headline,
      bossFocusMetrics: toolArgs.bossFocusMetrics || [],
      directive: toolArgs.directive,
      portfolioCalls: toolArgs.portfolioCalls || [],
      fullReport: toolArgs.fullReport || "",
      bossStatus: "unread",
      routedTo: "pending",
      createdAt: now,
    };
    reg.executiveReviews.unshift(review);
    reg.executiveReviews = reg.executiveReviews.slice(0, 20);
    if (reg.director) {
      reg.director.status = "done";
      reg.director.runState = "RUN_STATE_IDLE";
      reg.director.brief = toolArgs.directive;
      reg.director.currentTask = `✅ 报告 ${review.id} 已出炉`;
      reg.director.latestReviewId = review.id;
      reg.director.updatedAt = now;
      if (Array.isArray(toolArgs.bossFocusMetrics) && toolArgs.bossFocusMetrics.length > 0) {
        reg.director.bossFocus = toolArgs.bossFocusMetrics;
      }
      reg.director.logs = reg.director.logs || [];
      reg.director.logs.unshift(`[${ts}] 🧭 战略简报 (${review.id}) 已提交并送达老大审批箱：${toolArgs.headline}`);
    }
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Executive review ${review.id} posted & delivered to Boss Inbox: ${review.headline}` }], structuredContent: buildSnapshot() };
  }

  if (name === "review_executive_report") {
    reg.executiveReviews = reg.executiveReviews || [];
    const rev = toolArgs.reviewId
      ? reg.executiveReviews.find((x) => x.id === toolArgs.reviewId)
      : reg.executiveReviews[0];
    if (!rev) return { isError: true, content: [{ type: "text", text: `Executive review not found: ${toolArgs.reviewId || "(latest)"}` }] };
    if (toolArgs.action === "deliver_to_boss") {
      rev.bossStatus = "unread";
      rev.routedTo = "boss";
      rev.deliveredAt = now;
      if (reg.director) {
        reg.director.status = "done";
        reg.director.runState = "RUN_STATE_IDLE";
        reg.director.currentTask = `👑 ${rev.id} 已呈报老大`;
        reg.director.logs = reg.director.logs || [];
        reg.director.logs.unshift(`[${ts}] 👑 总监报告 (${rev.id}) 已正式汇报至老大审批箱`);
        reg.director.updatedAt = now;
      }
    } else if (toolArgs.action === "mark_read") {
      rev.bossStatus = "read";
      rev.readAt = now;
      if (toolArgs.bossNotes) rev.bossNotes = toolArgs.bossNotes;
      if (reg.director) {
        reg.director.status = "done";
        reg.director.runState = "RUN_STATE_IDLE";
        reg.director.currentTask = `✅ 老大已阅 (${rev.id})`;
        reg.director.logs = reg.director.logs || [];
        reg.director.logs.unshift(`[${ts}] ✅ 老大已阅批示 (${rev.id})${toolArgs.bossNotes ? `：${toolArgs.bossNotes}` : ""}`);
        reg.director.updatedAt = now;
      }
    } else if (toolArgs.action === "forward_to_lead") {
      rev.routedTo = toolArgs.routedTo || "lead";
      rev.forwardedAt = now;
      if (reg.director) {
        reg.director.status = "done";
        reg.director.runState = "RUN_STATE_IDLE";
        reg.director.currentTask = `🔀 已转交 ${rev.routedTo}`;
        reg.director.logs = reg.director.logs || [];
        reg.director.logs.unshift(`[${ts}] 🔀 总监报告 (${rev.id}) 已转交项目主管 (${rev.routedTo})`);
        reg.director.updatedAt = now;
      }
    }
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Executive report ${rev.id} updated (${toolArgs.action}).` }], structuredContent: buildSnapshot() };
  }

  function applyMeetingActionItems(targetProj, actionItems, meetingId) {
    const dispatched = [];
    if (!Array.isArray(actionItems) || actionItems.length === 0) return dispatched;
    for (const item of actionItems) {
      if (!item || !item.task) continue;
      const depId = item.departmentId || "";
      if (depId === "neon") {
        reg.hajimiVp.status = "coding";
        reg.hajimiVp.currentTask = item.task;
        reg.hajimiVp.logs = reg.hajimiVp.logs || [];
        reg.hajimiVp.logs.unshift(`[${ts}] 🏛️ 散会领命 (${meetingId})：${item.task}`);
        dispatched.push(`氖喵: ${item.task}`);
      } else if (depId === "carbon") {
        reg.carbonQa.status = "reviewing";
        reg.carbonQa.currentTask = item.task;
        reg.carbonQa.logs = reg.carbonQa.logs || [];
        reg.carbonQa.logs.unshift(`[${ts}] 🏛️ 散会领命 (${meetingId})：${item.task}`);
        dispatched.push(`碳喵: ${item.task}`);
      } else if (depId === "director") {
        reg.director.status = "reviewing";
        reg.director.currentTask = item.task;
        reg.director.logs = reg.director.logs || [];
        reg.director.logs.unshift(`[${ts}] 🏛️ 散会领命 (${meetingId})：${item.task}`);
        dispatched.push(`战略总监: ${item.task}`);
      } else if (depId === "docControl") {
        reg.docControl.status = "working";
        reg.docControl.currentTask = item.task;
        reg.docControl.logs = reg.docControl.logs || [];
        reg.docControl.logs.unshift(`[${ts}] 🏛️ 散会领命 (${meetingId})：${item.task}`);
        dispatched.push(`文控专员: ${item.task}`);
      } else if (targetProj && Array.isArray(targetProj.departments)) {
        const dept = targetProj.departments.find((d) => d.id === depId || d.roleZh === item.assignee);
        if (dept) {
          dept.status = "working";
          dept.currentTask = item.task;
          dept.logs = dept.logs || [];
          dept.logs.unshift(`[${ts}] 🏛️ 散会领命 (${meetingId})：${item.task}`);
          dispatched.push(`${dept.roleZh}: ${item.task}`);
        }
      }
    }
    return dispatched;
  }

  if (name === "convene_all_hands_meeting") {
    reg.meetings = reg.meetings || [];
    const targetProj = toolArgs.projectId ? loadProject(toolArgs.projectId) : null;
    const attendees = Array.isArray(toolArgs.attendees) && toolArgs.attendees.length > 0
      ? toolArgs.attendees
      : ["director", "product", "architect", "frontend", "backend", "qa", "neon", "carbon"];
    const keepOpen = Boolean(toolArgs.keepOpen);
    const meeting = {
      id: `MTG-${String(reg.meetings.length + 1).padStart(3, "0")}`,
      date: now.slice(0, 10),
      goal: toolArgs.goal,
      projectId: toolArgs.projectId || null,
      attendees,
      status: keepOpen ? "in_progress" : "concluded",
      discussion: toolArgs.discussion || [
        { speaker: "🧭 战略总监", view: `聚焦核心目标「${toolArgs.goal}」，先确认商业价值与 ROI，避免无效扩 scope。` },
        { speaker: "🏛️ 架构主管", view: "建议拆分为 MVP 核心链路 + 可回滚配置，降低改造风险。" },
        { speaker: "⚙️ 后端/前端主管", view: "接口与 UI 可并行发包给外包，关键路径控制在最短闭环。" },
        { speaker: "🧪 测试 & 🛡️ 安全主管", view: "按双轨制分流：核心变更进 4 步专测，小修走快车道冒烟。" },
      ],
      conclusion: toolArgs.conclusion || `参会成员达成共识：围绕「${toolArgs.goal}」按角色拆解待办并立即推进。`,
      minutes: toolArgs.minutes || `【氖喵 & 碳喵会议纪要】${now.slice(0, 10)} 召集 ${attendees.length} 人讨论「${toolArgs.goal}」，已形成共识决议与每人待办清单。`,
      actionItems: toolArgs.actionItems || [],
      createdAt: now,
    };
    reg.meetings.unshift(meeting);
    reg.meetings = reg.meetings.slice(0, 30);
    if (keepOpen) {
      reg.activeMeeting = {
        id: meeting.id,
        projectId: meeting.projectId,
        goal: meeting.goal,
        attendees: meeting.attendees,
        startedAt: now,
      };
    } else {
      reg.activeMeeting = null;
      const dispatched = applyMeetingActionItems(targetProj, meeting.actionItems, meeting.id);
      if (targetProj) {
        targetProj.docs = targetProj.docs || [];
        targetProj.docs.unshift({
          id: `DOC-${String(targetProj.docs.length + 1).padStart(3, "0")}`,
          title: `会议纪要：${toolArgs.goal.slice(0, 18)}`,
          category: "Minutes",
          version: targetProj.version || "v1.0",
          path: `docs/minutes-${meeting.id.toLowerCase()}.md`,
          summary: meeting.minutes,
          author: "氖喵 & 碳喵（文控归档）",
          updatedAt: now.slice(0, 10),
        });
        saveProject(targetProj);
      }
      saveRegistry(reg);
      return {
        content: [{ type: "text", text: `Meeting ${meeting.id} concluded (${attendees.length} attendees, ${dispatched.length} tasks dispatched) for goal: ${meeting.goal}` }],
        structuredContent: buildSnapshot(),
      };
    }
    saveRegistry(reg);
    return {
      content: [{ type: "text", text: `Meeting ${meeting.id} convened in 3F Conference Room with ${attendees.length} attendees: ${attendees.join(", ")}.` }],
      structuredContent: buildSnapshot(),
    };
  }

  if (name === "dismiss_meeting_and_dispatch") {
    reg.meetings = reg.meetings || [];
    const mid = toolArgs.meetingId || reg.activeMeeting?.id || reg.meetings[0]?.id;
    const meeting = reg.meetings.find((m) => m.id === mid) || null;
    const pid = toolArgs.projectId || meeting?.projectId || reg.activeMeeting?.projectId || reg.activeProjectId;
    const targetProj = pid ? loadProject(pid) : null;
    if (meeting) {
      meeting.status = "concluded";
      if (toolArgs.conclusion) meeting.conclusion = toolArgs.conclusion;
      if (toolArgs.minutes) meeting.minutes = toolArgs.minutes;
      if (Array.isArray(toolArgs.actionItems) && toolArgs.actionItems.length > 0) {
        meeting.actionItems = toolArgs.actionItems;
      }
      meeting.concludedAt = now;
    }
    const itemsToDispatch = toolArgs.actionItems || meeting?.actionItems || [];
    const dispatched = applyMeetingActionItems(targetProj, itemsToDispatch, mid || "MTG");
    const shouldArchive = toolArgs.archiveMinutes !== false;
    if (targetProj) {
      if (shouldArchive) {
        const goalTitle = (meeting?.goal || "专项会议").slice(0, 18);
        const minText = toolArgs.minutes || meeting?.minutes || `【氖喵 & 碳喵会议纪要】${now.slice(0, 10)} 散会并派发 ${dispatched.length} 项任务。`;
        targetProj.docs = targetProj.docs || [];
        targetProj.docs.unshift({
          id: `DOC-${String(targetProj.docs.length + 1).padStart(3, "0")}`,
          title: `会议纪要：${goalTitle}`,
          category: "Minutes",
          version: targetProj.version || "v1.0",
          path: `docs/minutes-${(mid || "mtg").toLowerCase()}.md`,
          summary: minText,
          author: "氖喵 & 碳喵（文控归档）",
          updatedAt: now.slice(0, 10),
        });
      }
      saveProject(targetProj);
    }
    reg.activeMeeting = null;
    saveRegistry(reg);
    return {
      content: [{ type: "text", text: `Meeting ${mid || "active"} dismissed! Minutes archived=${shouldArchive}, ${dispatched.length} attendees returned to workstations with new tasks.` }],
      structuredContent: buildSnapshot(),
    };
  }

  if (name === "worker_ask_boss") {
    const run = (reg.workflowRuns || []).find((r) => r.id === toolArgs.runId);
    if (!run) return { isError: true, content: [{ type: "text", text: `Workflow run not found: ${toolArgs.runId}` }] };
    const task = (run.tasks || []).find((t) => t.id === toolArgs.taskId);
    if (!task) return { isError: true, content: [{ type: "text", text: `Task ${toolArgs.taskId} not found in ${toolArgs.runId}` }] };
    task.status = "asking_boss";
    task.pendingQuestion = {
      actor: toolArgs.actor,
      question: String(toolArgs.question || "").trim(),
      options: Array.isArray(toolArgs.options) ? toolArgs.options : [],
      askedAt: now,
    };
    run.status = "awaiting_gate";
    run.updatedAt = now;
    const resolved = resolveActorTarget(reg, task.actor, run.projectId);
    if (resolved) {
      resolved.target.status = "blocked";
      resolved.target.currentTask = `❓ 请示老板：${task.pendingQuestion.question.slice(0, 14)}`;
      if (!resolved.isGlobal && resolved.proj) saveProject(resolved.proj);
    }
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Question from ${toolArgs.actor} queued in Boss Approval Inbox for ${run.id}/${task.id}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "bind_actor_conversation") {
    if (!isSafeId(toolArgs.conversationId)) {
      return { isError: true, content: [{ type: "text", text: `Invalid conversationId: ${toolArgs.conversationId}` }] };
    }
    const resolved = resolveActorTarget(reg, toolArgs.actor, toolArgs.projectId);
    if (!resolved) {
      return { isError: true, content: [{ type: "text", text: `Unknown actor "${toolArgs.actor}"` }] };
    }
    const t = resolved.target;
    t.conversationId = toolArgs.conversationId;
    t.runState = "RUN_STATE_RUNNING";
    t.status = "thinking";
    if (toolArgs.model) t.modelTier = toolArgs.model;
    if (toolArgs.task) t.currentTask = String(toolArgs.task).slice(0, 28);
    t.conversationHistory = t.conversationHistory || [];
    t.conversationHistory.unshift({
      conversationId: toolArgs.conversationId,
      title: toolArgs.title || `${resolved.label}`,
      model: toolArgs.model || resolved.defaultModel,
      task: toolArgs.task || t.currentTask || "",
      createdAt: now,
    });
    t.conversationHistory = t.conversationHistory.slice(0, 10);
    t.thoughts = t.thoughts || [];
    t.thoughts.unshift({
      time: ts,
      isoTime: now,
      phase: "start",
      status: "thinking",
      text: `已绑定独立后台对话 (${toolArgs.conversationId.slice(0, 8)} · ${toolArgs.model || resolved.defaultModel})，真实模型正在运行中！`,
    });
    t.logs = t.logs || [];
    t.logs.unshift(`[${ts}] 💬 已启动独立对话 ${toolArgs.conversationId.slice(0, 8)} (${toolArgs.model || resolved.defaultModel})`);
    t.updatedAt = now;
    if (!resolved.isGlobal && resolved.proj) saveProject(resolved.proj);
    if (toolArgs.fromActor && toolArgs.fromActor !== "boss") {
      reg.handoffs = reg.handoffs || [];
      reg.handoffs.unshift({
        id: `HO-${String(reg.handoffs.length + 1).padStart(3, "0")}`,
        time: ts,
        projectId: resolved.proj?.id || null,
        fromActor: toolArgs.fromActor,
        toActor: toolArgs.actor,
        model: toolArgs.model || resolved.defaultModel,
        task: toolArgs.task || "",
        conversationId: toolArgs.conversationId,
        createdAt: now,
      });
      reg.handoffs = reg.handoffs.slice(0, 40);
    }
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Bound conversation ${toolArgs.conversationId} to ${resolved.label}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "report_agent_thought") {
    const actor = String(toolArgs.actor || "").trim();
    const phase = toolArgs.phase || "progress";
    const entry = {
      time: ts,
      isoTime: now,
      phase,
      status: toolArgs.status,
      text: String(toolArgs.thought || "").trim(),
    };
    const phaseIcon = phase === "start" ? "🚀" : phase === "finding" ? "💡" : phase === "complete" ? "✅" : phase === "error" ? "⚠️" : "🧠";
    let actorLabel = actor;

    const recordOnTarget = (target, label) => {
      target.status = toolArgs.status;
      if (toolArgs.currentTask) target.currentTask = toolArgs.currentTask;
      if (phase === "complete" || ["done", "idle", "blocked", "awaiting_inspection"].includes(toolArgs.status)) {
        target.runState = "RUN_STATE_IDLE";
      }
      target.thoughts = target.thoughts || [];
      target.thoughts.unshift(entry);
      target.thoughts = target.thoughts.slice(0, 30);
      target.logs = target.logs || [];
      target.logs.unshift(`[${ts}] ${phaseIcon} ${entry.text.slice(0, 120)}`);
      target.logs = target.logs.slice(0, 40);
      target.updatedAt = now;
      actorLabel = label;
    };

    if (actor === "director") {
      recordOnTarget(reg.director, "🧭 战略总监");
      if (phase === "complete" && entry.text) reg.director.brief = entry.text;
    } else if (actor === "neon" || actor === "hajimi") {
      recordOnTarget(reg.hajimiVp, "🦺 氖喵");
    } else if (actor === "carbon") {
      recordOnTarget(reg.carbonQa, "🔍 碳喵");
    } else if (actor === "docControl") {
      recordOnTarget(reg.docControl, "🗂️ 文控专员");
    } else {
      const targetProj = toolArgs.projectId ? loadProject(toolArgs.projectId) : (reg.activeProjectId ? loadProject(reg.activeProjectId) : null);
      if (!targetProj) {
        return { isError: true, content: [{ type: "text", text: `Project not found for actor ${actor}: ${toolArgs.projectId}` }] };
      }
      const dept = (targetProj.departments || []).find((d) => d.id === actor);
      const contractor = !dept ? (targetProj.contractors || []).find((c) => c.id === actor) : null;
      if (dept) {
        recordOnTarget(dept, `${dept.icon || "🧑‍💼"} ${dept.roleZh}`);
        saveProject(targetProj);
      } else if (contractor) {
        recordOnTarget(contractor, `🦺 ${contractor.label}`);
        saveProject(targetProj);
      } else {
        return { isError: true, content: [{ type: "text", text: `Unknown actor "${actor}" in project ${targetProj.id}` }] };
      }
    }

    reg.liveFeed = reg.liveFeed || [];
    reg.liveFeed.unshift({ time: ts, actor, actorLabel, phase, status: toolArgs.status, text: entry.text });
    reg.liveFeed = reg.liveFeed.slice(0, 40);
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Recorded live thought (${phase}/${toolArgs.status}) for ${actorLabel}.` }], structuredContent: buildSnapshot() };
  }

  const proj = toolArgs.projectId ? loadProject(toolArgs.projectId) : null;
  if (!proj) return { isError: true, content: [{ type: "text", text: `Project not found: ${toolArgs.projectId}` }] };

  if (name === "update_project_workspace") {
    proj.workspacePath = String(toolArgs.workspacePath || "").trim();
    saveProject(proj);
    reg.hajimiVp.logs = reg.hajimiVp.logs || [];
    reg.hajimiVp.logs.unshift(`[${ts}] 📂 绑定项目「${proj.title}」物理路径：${proj.workspacePath || "(已清空)"}`);
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Updated workspacePath for ${proj.id}: ${proj.workspacePath || "(empty)"}` }], structuredContent: buildSnapshot() };
  }

  if (name === "submit_master_plan") {
    proj.phase = "awaiting_plan_approval";
    proj.masterPlan = { summary: toolArgs.summary, assignments: toolArgs.assignments || [], acceptanceCriteria: toolArgs.acceptanceCriteria || [], status: "awaiting_approval", submittedAt: now };
    saveProject(proj);
    reg.hajimiVp.status = "reviewing"; reg.hajimiVp.currentFloor = "PH";
    reg.hajimiVp.currentTask = `${proj.floor}F 总计划已初审完毕，请老大在审批箱拍板！`;
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Master Plan for ${proj.id} queued in Boss Inbox.` }], structuredContent: buildSnapshot() };
  }

  if (name === "review_master_plan") {
    const approved = toolArgs.decision === "approved";
    if (proj.masterPlan) proj.masterPlan.status = approved ? "approved" : "revision_requested";
    proj.phase = approved ? "executing" : "planning";
    saveProject(proj);
    reg.hajimiVp.status = approved ? "coding" : "planning";
    reg.hajimiVp.currentTask = approved ? `老大已批！包工头一号正往 ${proj.floor}F 派发外包工 🦺` : `正修订 ${proj.floor}F 总计划`;
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Master Plan for ${proj.id}: ${toolArgs.decision}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "hire_contractor") {
    const cid = toolArgs.contractorId || `ext-${Date.now().toString(36).slice(-4)}`;
    if (!isSafeId(cid)) {
      return { isError: true, content: [{ type: "text", text: `Invalid contractorId: ${cid}` }] };
    }
    const contractor = {
      id: cid,
      departmentId: toolArgs.departmentId,
      label: toolArgs.label,
      task: toolArgs.task,
      allowedPaths: toolArgs.allowedPaths || [],
      maxToolCalls: toolArgs.maxToolCalls || reg.defaultContractorMaxCalls || 20,
      modelTier: toolArgs.modelTier || "flash",
      toolCalls: 0,
      estTokens: 0,
      estCostUsd: 0,
      gitCheckpoint: (() => {
        try {
          const cwd = proj.workspacePath || process.cwd();
          return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd, encoding: "utf8", timeout: 2000 }).trim();
        } catch { return "local-snap"; }
      })(),
      status: "working", // working | awaiting_inspection | over_budget | dismissed | rolled_back
      summary: "",
      modifiedFiles: [],
      hiredAt: now,
      updatedAt: now,
      logs: [`[${ts}] 🦺 签发外包工单上岗：${toolArgs.task}（白名单: ${(toolArgs.allowedPaths?.length ? toolArgs.allowedPaths : ["不限"]).join(", ")}）`],
    };
    proj.contractors = proj.contractors || [];
    proj.contractors.push(contractor);
    const d = proj.departments.find((x) => x.id === toolArgs.departmentId);
    if (d) {
      d.status = "coding";
      d.currentTask = `已发包给外包 [${toolArgs.label}]，坐等交活验货`;
      d.logs.unshift(`[${ts}] 🦺 发包给 ${toolArgs.label}：${toolArgs.task}`);
    }
    saveProject(proj);
    reg.stats = reg.stats || { totalHiredContractors: 0, totalDismissedContractors: 0 };
    reg.stats.totalHiredContractors += 1;
    if (toolArgs.sessionId) {
      reg.threadBindings = reg.threadBindings || {};
      reg.threadBindings[toolArgs.sessionId] = { projectId: proj.id, departmentId: toolArgs.departmentId, contractorId: cid };
    }
    reg.hajimiVp.currentTask = `已派外包 [${toolArgs.label}] 进驻 ${proj.floor}F 搬砖 🦺`;
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Hired contractor ${cid} (${toolArgs.label}) on ${proj.floor}F.` }], structuredContent: buildSnapshot() };
  }

  if (name === "submit_contractor_work") {
    const c = (proj.contractors || []).find((x) => x.id === toolArgs.contractorId);
    if (!c) return { isError: true, content: [{ type: "text", text: `Contractor not found: ${toolArgs.contractorId}` }] };
    c.status = "awaiting_inspection";
    c.runState = "RUN_STATE_IDLE";
    c.summary = toolArgs.summary;
    c.modifiedFiles = Array.from(new Set([...(c.modifiedFiles || []), ...(toolArgs.modifiedFiles || [])]));
    c.updatedAt = now;
    c.logs.unshift(`[${ts}] 📦 外包交活，请甲方主管验货：${toolArgs.summary}`);
    const d = proj.departments.find((x) => x.id === c.departmentId);
    if (d) { d.status = "reviewing"; d.currentTask = `正在验货外包 [${c.label}] 的交付物...`; }
    saveProject(proj);
    return { content: [{ type: "text", text: `Contractor ${c.id} submitted work for inspection.` }], structuredContent: buildSnapshot() };
  }

  if (name === "inspect_and_dismiss_contractor") {
    const c = (proj.contractors || []).find((x) => x.id === toolArgs.contractorId);
    if (!c) return { isError: true, content: [{ type: "text", text: `Contractor not found: ${toolArgs.contractorId}` }] };
    const ok = toolArgs.verdict === "ok";
    const d = proj.departments.find((x) => x.id === c.departmentId);
    if (ok) {
      c.status = "dismissed";
      c.dismissedAt = now;
      c.logs.unshift(`[${ts}] 💸 验货 OK！结账走人，不占编制`);
      if (d) {
        d.modifiedFiles = Array.from(new Set([...(d.modifiedFiles || []), ...(c.modifiedFiles || [])]));
        d.status = "done"; d.progress = 100;
        d.currentTask = `外包 [${c.label}] 验货 OK 已结账走人`;
        d.logs.unshift(`[${ts}] ✅ 验收通过并辞退外包 ${c.label}`);
      }
      reg.stats = reg.stats || { totalHiredContractors: 0, totalDismissedContractors: 0 };
      reg.stats.totalDismissedContractors += 1;
      // Clean up session bindings and any held fileLocks for dismissed contractor
      for (const [sid, b] of Object.entries(reg.threadBindings || {})) {
        if (b.contractorId === c.id) delete reg.threadBindings[sid];
      }
      for (const [fk, lock] of Object.entries(reg.fileLocks || {})) {
        if (lock.contractorId === c.id) delete reg.fileLocks[fk];
      }
      reg.hajimiVp.currentTask = `💸 ${proj.floor}F 外包 [${c.label}] 验货 OK 已结账下班！`;
      saveRegistry(reg);
    } else {
      c.status = "working";
      c.logs.unshift(`[${ts}] 🔁 验货打回返工：${toolArgs.feedback || "请按规范修正"}`);
      if (d) { d.status = "coding"; d.currentTask = `已将外包 [${c.label}] 打回返工`; }
    }
    c.updatedAt = now;
    saveProject(proj);
    return { content: [{ type: "text", text: `Contractor ${c.id} inspection verdict: ${toolArgs.verdict}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "rollback_contractor") {
    const c = (proj.contractors || []).find((x) => x.id === toolArgs.contractorId);
    if (!c) return { isError: true, content: [{ type: "text", text: `Contractor not found: ${toolArgs.contractorId}` }] };
    let gitMsg = "记录级回滚完成";
    if (c.gitCheckpoint && c.gitCheckpoint !== "local-snap" && (c.modifiedFiles || []).length > 0) {
      try {
        const cwd = proj.workspacePath || process.cwd();
        execFileSync("git", ["checkout", c.gitCheckpoint, "--", ...c.modifiedFiles], { cwd, encoding: "utf8", timeout: 4000 });
        gitMsg = `Git 已回滚 ${c.modifiedFiles.length} 个文件至基线 ${c.gitCheckpoint}`;
      } catch {
        gitMsg = `已标记回滚（基线 ${c.gitCheckpoint}，请确认本地工作区状态）`;
      }
    }
    c.status = "rolled_back";
    c.rolledBackAt = now;
    c.logs = c.logs || [];
    c.logs.unshift(`[${ts}] ⏪ 黑匣子回滚：${toolArgs.reason || "验货未通过，一键撤回改动"} (${gitMsg})`);
    for (const [sid, b] of Object.entries(reg.threadBindings || {})) {
      if (b.contractorId === c.id) delete reg.threadBindings[sid];
    }
    for (const [fk, lock] of Object.entries(reg.fileLocks || {})) {
      if (lock.contractorId === c.id) delete reg.fileLocks[fk];
    }
    reg.stats = reg.stats || { totalHiredContractors: 0, totalDismissedContractors: 0, totalRollbacks: 0 };
    reg.stats.totalRollbacks = (reg.stats.totalRollbacks || 0) + 1;
    reg.hajimiVp.currentTask = `⏪ 已对 ${proj.floor}F 外包 [${c.label}] 执行黑匣子一键回滚！`;
    saveRegistry(reg);
    saveProject(proj);
    return { content: [{ type: "text", text: `Rolled back contractor ${c.id}: ${gitMsg}` }], structuredContent: buildSnapshot() };
  }

  if (name === "update_department_thread") {
    const d = proj.departments.find((x) => x.id === toolArgs.departmentId);
    if (!d) return { isError: true, content: [{ type: "text", text: `Unknown department: ${toolArgs.departmentId}` }] };
    d.status = toolArgs.status; d.currentTask = toolArgs.currentTask;
    if (typeof toolArgs.progress === "number") d.progress = Math.max(0, Math.min(100, Math.round(toolArgs.progress)));
    if (Array.isArray(toolArgs.modifiedFiles)) d.modifiedFiles = Array.from(new Set([...(d.modifiedFiles || []), ...toolArgs.modifiedFiles]));
    if (toolArgs.log) d.logs.unshift(`[${ts}] ${toolArgs.log}`);
    saveProject(proj);
    return { content: [{ type: "text", text: `Updated ${proj.floor}F ${d.roleZh}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "submit_for_acceptance") {
    proj.phase = "awaiting_acceptance";
    proj.deliverySummary = { summary: toolArgs.summary, highlights: toolArgs.highlights || [], modifiedFiles: toolArgs.modifiedFiles || [], submittedAt: now };
    saveProject(proj);
    reg.hajimiVp.status = "reviewing"; reg.hajimiVp.currentFloor = "PH";
    reg.hajimiVp.currentTask = `${proj.floor}F 外包全部结账完工，恭请老大终审验收！`;
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Deliverables for ${proj.id} submitted to Boss Inbox.` }], structuredContent: buildSnapshot() };
  }

  if (name === "sign_off_acceptance") {
    const ok = toolArgs.verdict === "accepted";
    proj.phase = ok ? "accepted" : "executing";
    proj.hasAlert = false;
    for (const d of proj.departments) { d.status = ok ? "done" : "coding"; d.progress = ok ? 100 : 75; d.currentTask = ok ? "老大验收通过！放烟花 🎉" : "返工中"; }
    saveProject(proj);
    reg.hajimiVp.status = ok ? "done" : "planning";
    reg.hajimiVp.currentTask = ok ? `🎉 ${proj.floor}F 验收通过！包工头一号带头放烟花！` : `收到！立刻重新发包返工`;
    saveRegistry(reg);
    return { content: [{ type: "text", text: `Boss verdict for ${proj.id}: ${toolArgs.verdict}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "submit_daily_report") {
    proj.dailyReports = proj.dailyReports || [];
    const report = {
      id: `dr-${Date.now().toString(36).slice(-4)}`,
      date: toolArgs.date || now.slice(0, 10),
      author: toolArgs.author || "项目经理",
      completed: toolArgs.completed || [],
      inProgress: toolArgs.inProgress || [],
      tomorrowPlan: toolArgs.tomorrowPlan || [],
      blockers: toolArgs.blockers || [],
      carbonQaNote: toolArgs.carbonQaNote || "碳喵巡检：今日零越界、零回滚，算力消耗正常。",
      bossStatus: "unread",
      submittedAt: now,
    };
    proj.dailyReports.unshift(report);
    saveProject(proj);
    return { content: [{ type: "text", text: `Daily report submitted for ${proj.title} (${report.date}).` }], structuredContent: buildSnapshot() };
  }

  if (name === "review_daily_report") {
    const dr = (proj.dailyReports || []).find((x) => x.id === toolArgs.reportId);
    if (!dr) return { isError: true, content: [{ type: "text", text: `Daily report not found: ${toolArgs.reportId}` }] };
    dr.bossStatus = toolArgs.bossStatus;
    if (toolArgs.bossStatus === "urgent") proj.health = "red";
    saveProject(proj);
    return { content: [{ type: "text", text: `Daily report ${dr.id} marked as ${dr.bossStatus}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "add_requirement") {
    proj.requirements = proj.requirements || [];
    const req = {
      id: `REQ-${String(proj.requirements.length + 1).padStart(3, "0")}`,
      title: toolArgs.title,
      priority: toolArgs.priority || "P1",
      status: toolArgs.status || "backlog",
      owner: toolArgs.owner || "产品经理",
      version: toolArgs.version || proj.version || "v1.0",
      createdAt: now.slice(0, 10),
    };
    proj.requirements.unshift(req);
    saveProject(proj);
    return { content: [{ type: "text", text: `Added requirement ${req.id} to ${proj.title}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "report_bug_hotfix") {
    proj.bugs = proj.bugs || [];
    const bug = {
      id: `BUG-${String(proj.bugs.length + 1).padStart(3, "0")}`,
      title: toolArgs.title,
      severity: toolArgs.severity || "high",
      status: toolArgs.status || "open",
      reportedAt: now.slice(0, 10),
    };
    proj.bugs.unshift(bug);
    saveProject(proj);
    return { content: [{ type: "text", text: `Logged bug ${bug.id} on ${proj.title}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "move_to_maintenance") {
    proj.phase = "maintenance";
    proj.version = toolArgs.version || proj.version || "v1.0.0";
    saveProject(proj);
    return { content: [{ type: "text", text: `Moved ${proj.title} (${proj.version}) to 1F Maintenance Server Room.` }], structuredContent: buildSnapshot() };
  }

  if (name === "submit_for_qa") {
    proj.qaQueue = proj.qaQueue || [];
    const item = {
      id: `QA-${String(proj.qaQueue.length + 1).padStart(3, "0")}`,
      reqId: toolArgs.reqId,
      title: toolArgs.title,
      submittedBy: toolArgs.submittedBy || "研发主管",
      files: toolArgs.files || [],
      stage: "qa_testing", // qa_testing | dual_cat_review | in_boss_checklist | failed_returned | boss_accepted
      checks: { unit: false, e2e: false, edgeSecurity: false, regression: false },
      qaSummary: "",
      neonNote: "",
      carbonNote: "",
      updatedAt: now,
    };
    proj.qaQueue.unshift(item);
    saveProject(proj);
    return { content: [{ type: "text", text: `Submitted ${item.reqId} (${item.id}) to Independent QA Testing Dept.` }], structuredContent: buildSnapshot() };
  }

  if (name === "submit_qa_report") {
    const item = (proj.qaQueue || []).find((x) => x.id === toolArgs.qaItemId);
    if (!item) return { isError: true, content: [{ type: "text", text: `QA item not found: ${toolArgs.qaItemId}` }] };
    item.qaSummary = toolArgs.summary;
    if (toolArgs.verdict === "passed") {
      item.checks = { unit: true, e2e: true, edgeSecurity: true, regression: true, ...(toolArgs.checks || {}) };
      item.stage = "dual_cat_review";
    } else {
      item.stage = "failed_returned";
    }
    item.updatedAt = now;
    saveProject(proj);
    return { content: [{ type: "text", text: `QA report (${toolArgs.verdict}) submitted for ${item.id} -> ${item.stage}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "dual_cat_review_to_acceptance") {
    const item = (proj.qaQueue || []).find((x) => x.id === toolArgs.qaItemId);
    if (!item) return { isError: true, content: [{ type: "text", text: `QA item not found: ${toolArgs.qaItemId}` }] };
    item.neonNote = toolArgs.neonNote || "氖喵复核：需求完整度与交付物核对 OK";
    item.carbonNote = toolArgs.carbonNote || "碳喵复核：测试覆盖率与风控检查 OK";
    if (toolArgs.decision === "approve_to_boss") {
      item.stage = "in_boss_checklist";
      proj.acceptanceChecklist = proj.acceptanceChecklist || [];
      proj.acceptanceChecklist.unshift({
        id: `ACC-${String(proj.acceptanceChecklist.length + 1).padStart(3, "0")}`,
        qaItemId: item.id,
        reqId: item.reqId,
        title: item.title,
        qaSummary: item.qaSummary,
        neonNote: item.neonNote,
        carbonNote: item.carbonNote,
        status: "pending_boss",
        addedAt: now.slice(0, 10),
      });
    } else {
      item.stage = "qa_testing";
    }
    item.updatedAt = now;
    saveProject(proj);
    return { content: [{ type: "text", text: `Dual-cat review (${toolArgs.decision}) recorded for ${item.id}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "sign_off_acceptance_item") {
    const acc = (proj.acceptanceChecklist || []).find((x) => x.id === toolArgs.acceptanceId);
    if (!acc) return { isError: true, content: [{ type: "text", text: `Acceptance item not found: ${toolArgs.acceptanceId}` }] };
    acc.status = toolArgs.verdict === "accepted" ? "accepted" : "rework";
    acc.bossNotes = toolArgs.notes || "";
    const req = (proj.requirements || []).find((r) => r.id === acc.reqId);
    if (req) req.status = toolArgs.verdict === "accepted" ? "done" : "rework";
    saveProject(proj);
    return { content: [{ type: "text", text: `Boss sign-off (${toolArgs.verdict}) saved for ${acc.id}.` }], structuredContent: buildSnapshot() };
  }

  if (name === "publish_project_doc") {
    proj.docs = proj.docs || [];
    const doc = {
      id: `DOC-${String(proj.docs.length + 1).padStart(3, "0")}`,
      title: toolArgs.title,
      category: toolArgs.category || "Guide",
      version: toolArgs.version || proj.version || "v1.0",
      path: toolArgs.path || `docs/${toolArgs.category?.toLowerCase() || "doc"}-${proj.docs.length + 1}.md`,
      summary: toolArgs.summary || "由 2F 文控专员统一整理归档",
      author: "文控专员",
      updatedAt: now.slice(0, 10),
    };
    proj.docs.unshift(doc);
    if (reg.docControl) {
      reg.docControl.status = "done";
      reg.docControl.runState = "RUN_STATE_IDLE";
      reg.docControl.updatedAt = now;
      reg.docControl.currentTask = `已归档《${doc.title.slice(0, 14)}》`;
      reg.docControl.logs = reg.docControl.logs || [];
      reg.docControl.logs.unshift(`[${ts}] 🗂️ 归档 ${proj.title}《${doc.title}》(${doc.version})`);
      saveRegistry(reg);
    }
    saveProject(proj);
    return { content: [{ type: "text", text: `Published document ${doc.id}: ${doc.title} (${doc.version})` }], structuredContent: buildSnapshot() };
  }

    if (name === "manage_department_roster") {
    proj.departments = proj.departments || [];
    if (toolArgs.action === "hire") {
      const nid = toolArgs.departmentId || `lead-${Date.now().toString(36).slice(-4)}`;
      if (!isSafeId(nid)) {
        return { isError: true, content: [{ type: "text", text: `Invalid departmentId: ${nid}` }] };
      }
      if (proj.departments.some((d) => d.id === nid)) {
        return { isError: true, content: [{ type: "text", text: `Department already exists: ${nid}` }] };
      }
      const newLead = {
        id: nid,
        name: toolArgs.roleZh || "新主管",
        roleZh: toolArgs.roleZh || "新主管",
        icon: toolArgs.icon || "🧑‍💼",
        agent: "project-director",
        tier: "pro",
        rig: toolArgs.rig || "mac",
        status: "idle",
        progress: 0,
        toolCalls: 0,
        consecutiveErrors: 0,
        currentTask: toolArgs.task || "新入职待命中",
        modifiedFiles: [],
        threads: [],
        logs: [`[${ts}] ➕ 新聘主管 ${toolArgs.roleZh || nid} 入职！`],
        updatedAt: now,
      };
      proj.departments.push(newLead);
      saveProject(proj);
      return { content: [{ type: "text", text: `Hired new Project Lead ${newLead.roleZh} (${newLead.id}).` }], structuredContent: buildSnapshot() };
    }
    if (toolArgs.action === "dismiss") {
      if (proj.departments.length <= 1) {
        return { isError: true, content: [{ type: "text", text: "Cannot dismiss the last remaining Project Lead on a project floor." }] };
      }
      const before = proj.departments.length;
      proj.departments = proj.departments.filter((d) => d.id !== toolArgs.departmentId);
      if (proj.departments.length === before) {
        return { isError: true, content: [{ type: "text", text: `Department not found: ${toolArgs.departmentId}` }] };
      }
      saveProject(proj);
      return { content: [{ type: "text", text: `Dismissed Project Lead ${toolArgs.departmentId}.` }], structuredContent: buildSnapshot() };
    }
    if (toolArgs.action === "update_task") {
      const d = proj.departments.find((x) => x.id === toolArgs.departmentId);
      if (!d) return { isError: true, content: [{ type: "text", text: `Department not found: ${toolArgs.departmentId}` }] };
      d.currentTask = toolArgs.task || d.currentTask;
      d.status = "coding";
      d.logs = d.logs || [];
      d.logs.unshift(`[${ts}] 📋 任务调整：${d.currentTask}`);
      saveProject(proj);
      return { content: [{ type: "text", text: `Updated task for ${d.roleZh}.` }], structuredContent: buildSnapshot() };
    }
    return { isError: true, content: [{ type: "text", text: `Unknown roster action: ${toolArgs.action}` }] };
  }

  return { isError: true, content: [{ type: "text", text: `Unknown tool: ${name}` }] };
}

function sendJson(obj) { process.stdout.write(JSON.stringify(obj) + "\n"); }
async function handleMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.id === undefined || msg.id === null) return;
  const { id, method, params } = msg;
  if (method === "initialize") {
    sendJson({ jsonrpc: "2.0", id, result: { protocolVersion: "2024-11-05", capabilities: { tools: {}, resources: {}, extensions: { "io.modelcontextprotocol/ui": {}, "com.google.antigravity/ui": { entrypoints: ["aux_pane", "global"] } } }, serverInfo: { name: "pixel-hq-office-hub", version: "2.6.0" } } });
    return;
  }
  if (method === "ping") { sendJson({ jsonrpc: "2.0", id, result: {} }); return; }
  if (method === "tools/list") { sendJson({ jsonrpc: "2.0", id, result: { tools: TOOLS } }); return; }
  if (method === "tools/call") { sendJson({ jsonrpc: "2.0", id, result: await handleToolCall(params?.name, params?.arguments || {}) }); return; }
  if (method === "resources/list") { sendJson({ jsonrpc: "2.0", id, result: { resources: [{ uri: OFFICE_UI_URI, name: "Pixel Tower HQ", description: "Interactive multi-project pixel skyscraper with ephemeral contractors", mimeType: "text/html;profile=mcp-app" }] } }); return; }
  if (method === "resources/read") {
    if (params?.uri === OFFICE_UI_URI) {
      const html = fs.existsSync(OFFICE_HTML_PATH) ? fs.readFileSync(OFFICE_HTML_PATH, "utf8") : "<html><body><h1>UI missing</h1></body></html>";
      sendJson({ jsonrpc: "2.0", id, result: { contents: [{ uri: OFFICE_UI_URI, mimeType: "text/html;profile=mcp-app", text: html }] } });
      return;
    }
    sendJson({ jsonrpc: "2.0", id, error: { code: -32602, message: `Resource not found: ${params?.uri}` } });
    return;
  }
  sendJson({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
}

let buffer = "";
let msgQueue = Promise.resolve();
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let nl;
  while ((nl = buffer.indexOf("\n")) !== -1) {
    const line = buffer.slice(0, nl).trim();
    buffer = buffer.slice(nl + 1);
    if (!line) continue;
    let parsed;
    try { parsed = JSON.parse(line); } catch (err) {
      sendJson({ jsonrpc: "2.0", id: null, error: { code: -32700, message: `Parse error: ${err.message}` } });
      continue;
    }
    msgQueue = msgQueue.then(() => handleMessage(parsed)).catch((err) => {
      sendJson({ jsonrpc: "2.0", id: parsed?.id ?? null, error: { code: -32603, message: `Internal error: ${err.message}` } });
    });
  }
});
