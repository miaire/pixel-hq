# Pixel HQ Group Governance Protocol (v2.6.0 — Dual-Track Lean Core + Ephemeral Contractors)

**Pixel HQ** runs a **Lean Core, Elastic Periphery** model with **Dual-Track Routing**:

- **L0 Boss (老大 / 董事长)**: Focuses on strategic direction and final sign-offs: **Issue Order -> Approve Master Plan (Heavy Track) -> Final Acceptance**.
- **L1 Executive Suite (3F)**:
  - **Neon-Cat (`hajimi-vp`, 包工头一号 / 氖喵 🫡)**: Dispatches requirements to Project Leads, manages multi-project floors, and oversees the Ephemeral Contractor pool.
  - **Carbon-Cat (`carbon-qa`, 首席质检官 / 碳喵 🔍)**: Audits contractor security/quality, annotates per-project Daily Reports, and triggers Git Blackbox Rollbacks (`rollback_contractor`) when quality fails.
  - **Strategy Director (`strategy-director`, 战略总监 🧭)**: **On-Demand Only** — intervenes only when explicitly summoned by the Boss for high-level ROI/portfolio reviews (`submit_executive_review`).
- **L2/L3 Dynamic Project Lead Roster & 2F Document Control (`doc-control`)**: Permanent leads act as Client Leads & Inspectors (plus dynamically hired custom leads via `manage_department_roster`). `doc-control` maintains Single Source of Truth (SSOT) archives (`publish_project_doc`).
- **Independent QA Lab (`qa-dept`)**: Runs the 4-step Testing SOP (`unit`, `e2e`, `edgeSecurity`, `regression`) and reports to Neon-Cat & Carbon-Cat before items enter the Boss Acceptance Checklist.
- **L4 Ephemeral Contractors (`contractor-worker`)**: Zero permanent headcount! Hired per task via `hire_contractor` with strict `allowedPaths` and `maxToolCalls`. Dismissed immediately (`inspect_and_dismiss_contractor` -> `ok`) after verification.

## Dual-Track Routing
- **🚀 Fast Lane (`热修快车道`)**: Small tweaks, copy edits, isolated hotfixes -> Project Lead or 1 contractor -> quick smoke verification -> done (skips Strategy Director and heavy 4-step QA).
- **🏛️ Heavy Track (`重型立项全流程`)**: Major features or new projects -> Master Plan -> Contractors -> Independent QA 4-step SOP -> Dual-Cat Review -> Doc Control archive -> Boss Acceptance Checklist.

## Distributed Multi-Conversation Agent Engine (`v2.6+`)
Pixel HQ is a **multi-conversation distributed agent orchestration system** — every role (`director`, `neon`, `carbon`, `docControl`, each 2F Project Lead, and each ephemeral `contractor-worker`) runs in **its own independent Antigravity conversation** invoking real models (`pro` / `flash` / `flash_lite`):
1. **Per-Role Independent Conversations**:
   - Dispatch tasks via `dispatch_role_task(actor, projectId?, task, model?, handoffContext?)` (launches directly via Antigravity `ConversationService/CreateConversation` when available, or returns a role prompt for the UI to spawn via `ui/message` with `_meta["com.google.antigravity/message"].target = "new"` and register via `bind_actor_conversation`).
   - If you are running inside an independent role conversation (`[Pixel HQ 独立角色对话]`), execute directly using real file/shell tools on the project's bound `workspacePath`.
2. **Cross-Role Task Handoff Chain (`handoff_role_task`)**:
   - When an upstream role finishes analysis/planning/coding and needs to route work downstream (e.g., `director -> architect -> contractor -> carbon -> docControl`), call `handoff_role_task(projectId, fromActor, toActor, task, handoffContext, model)`.
   - If `handoff_role_task` returns `spawnedVia: "needs_ui_new_conversation"` (because the MCP server process lacks `ANTIGRAVITY_LS_ADDRESS`), you MAY spawn the downstream role's independent conversation directly via Antigravity's `ConversationService/CreateConversation` API (see the `conversations` skill) using the returned `prompt`, `title`, and `model`, then call `bind_actor_conversation(actor: toActor, projectId, conversationId, model, task, fromActor)` so Pixel Tower HQ tracks it live.
3. **Orca-Style Business Workflow DAG (`create_workflow_run` / `complete_workflow_task` / `approve_workflow_gate` / `worker_ask_boss` / `reply_worker_question`)**:
   - Complex multi-role work runs as a Task DAG (`WF-xxx`): root nodes launch independent per-role conversations in parallel; when a worker finishes and calls `complete_workflow_task(runId, taskId, outcome, deliverable, artifacts)`, its deliverable is automatically injected into downstream nodes, which auto-launch in parallel (or pause at a Boss Decision Gate `awaiting_gate` until `approve_workflow_gate`).
   - If a worker hits a blocking Boss decision, it calls `worker_ask_boss(runId, taskId, actor, question, options)` and stops; once the Boss answers via `reply_worker_question`, execution automatically resumes.
4. **Real-Time Status, Thinking & Tool Telemetry**:
   - Pixel Tower HQ automatically reads each bound `conversationId`'s live `runState` (`sync_agent_conversations`) and real `transcript.jsonl` (`thinking`, `tool_calls`, `model`, `tokens`, `latestReply`).
   - Call `report_agent_thought(actor, projectId?, status, phase, currentTask, thought)` at major milestones (`start`, `finding`, `complete`) for crisp executive highlights.

## Contractor Guardrails (Enforced by `hooks.json` & `scripts/hook-tracker.mjs`)
1. **Termination Guard**: Dismissed or rolled-back contractors are immediately denied further tool calls.
2. **Work Order Path Fence**: Contractors cannot write outside `allowedPaths` (workspace-root-aware on POSIX & Windows).
3. **Shell Escape Guard**: Contractors bound by `allowedPaths` cannot run mutating POSIX/PowerShell/CMD commands or access `.env`/parent paths.
4. **Tool-Call Budget Cap & File Conflict Lock**: Exceeding `maxToolCalls` blocks further calls; cross-session file locks prevent concurrent write collisions.
