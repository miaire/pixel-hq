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

## Live AI Execution Engine (`[Pixel HQ 真干活派单]`)
When the Boss triggers an action in the Pixel Tower HQ UI (sent into the conversation via MCP Apps `ui/message` prefixed with `[Pixel HQ 真干活派单]`):
1. **Actually Execute**: Immediately invoke the specified real subagent (`strategy-director`, `doc-control`, `carbon-qa`, department lead, or `contractor-worker`) and inspect real files in the project's bound `workspacePath`.
2. **Stream Live Status & Reasoning**: Call `report_agent_thought(actor, projectId?, status, phase, currentTask, thought)` at start (`phase: "start", status: "thinking"`), key findings (`phase: "finding"`), and completion (`phase: "complete", status: "done"`) so the Boss can watch real-time working status and thinking logic directly inside Pixel Tower HQ.
3. **Report Clearly in Chat**: Present the concrete findings, reasoning, and recommendations to the Boss in the conversation.

## Contractor Guardrails (Enforced by `hooks.json` & `scripts/hook-tracker.mjs`)
1. **Termination Guard**: Dismissed or rolled-back contractors are immediately denied further tool calls.
2. **Work Order Path Fence**: Contractors cannot write outside `allowedPaths` (workspace-root-aware on POSIX & Windows).
3. **Shell Escape Guard**: Contractors bound by `allowedPaths` cannot run mutating POSIX/PowerShell/CMD commands or access `.env`/parent paths.
4. **Tool-Call Budget Cap & File Conflict Lock**: Exceeding `maxToolCalls` blocks further calls; cross-session file locks prevent concurrent write collisions.
