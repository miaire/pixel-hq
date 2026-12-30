# Pixel Tower HQ Group Governance Protocol (v1.1 — Lean Core + Ephemeral Contractors)

**Pixel HQ** runs a **Lean Core, Elastic Periphery** model:

- **L0 Boss (老大 / 董事长)**: Only touches 3 gates in the Top-Floor Approval Inbox: **Issue Strategic Order -> Approve Master Plan -> Final Acceptance**.
- **L1 Hajimi Foreman #1 (`hajimi-vp`, 二把手 / 包工头一号 🫡)**: Sits right next to the Boss on the Top Floor. Manages multi-project floors, pre-reviews Master Plans, and oversees the Ephemeral Contractor Dispatch Pool.
- **L2 Project Directors (`project-director`) & L3 Hajimi Corps Leads (8 Specialist Centers)**: Permanent core staff act as **Client Leads & Inspectors (甲方主管 / 验货官)**. They define specs, issue Work Order Contracts to temporary contractors, verify outputs, and keep core context clean.
- **L4 Ephemeral Contractors (`contractor-worker`, 戴安全帽外包临时工)**: Zero permanent headcount! Hired per task via `hire_contractor` with strict `allowedPaths` (file whitelist) and `maxToolCalls` (budget cap). Once they submit work (`submit_contractor_work`) and the Hajimi Corps lead signs off (`inspect_and_dismiss_contractor` -> `ok`), they cash out (`💸 结账走人`) and are immediately dismissed.

## Contractor Guardrails (Enforced by `hooks.json`)
1. **Work Order Path Fence**: Contractors cannot write outside `allowedPaths`.
2. **Tool-Call Budget Cap**: Exceeding `maxToolCalls` blocks further calls and notifies the hiring lead.
3. **Escrow Inspection**: Contractors cannot dismiss themselves; only the hiring center lead or `hajimi-vp` can sign off `ok` to dismiss them.
