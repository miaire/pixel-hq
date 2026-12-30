<p align="center">
  <img src="assets/logo.png" width="140" alt="Pixel HQ Logo" />
</p>

# 🏛️ Pixel HQ (v2.6.0) — Boutique 4-Floor Multi-Agent HQ for Google Antigravity

> **A visual pixel-art 4-floor boutique HQ plugin for Google Antigravity featuring Dual-Track workflow (`🚀 热修快车道` vs `🏛️ 重型立项全流程`), 3F Custom-Invite Meeting & Task Dispatch Mode (`自由拉人开会 → 讨论纪要 → 散会开干`), Dynamic Project Lead Roster (`招人 / 解雇 / 直派任务`), On-Demand Strategy Director, Independent QA Lab, 2F Document Control, 1F Maintenance Server Room, and sandboxed ephemeral contractors.**

## ✨ 4-Floor Architecture Overview

- **👑 3F Executive Penthouse**:
  - **Boss Office (董事长)**, **On-Demand Strategy Director** (`agents/strategy-director.md` + `docs/memory/strategy-director.memory.md`, summoned only when the Boss requests executive review), **Neon-Cat Foreman #1** (`agents/hajimi-vp.md`), and **Carbon-Cat Chief QA & Risk Officer** (`agents/carbon-qa.md`).
  - **🏛️ 3F Group Conference Room**: Supports both **Custom-Invite Meeting Mode** (pull any chosen attendees around the pixel table to debate & dispatch tasks) and **Daily Project Standup Reports**, plus the 3F Coffee & Snack Bar.
- **💻 2F Active R&D Studio**:
  - Multi-project switcher, **Dynamic Project Lead Roster** (Mac / RTX 5090 rigs, hanging project load plaques, floating task scrolls, Boss Direct-Dispatch, live `"🏛️ 去3F开会了"` empty-seat indicator during meetings), paginated **Ephemeral Contractor Zone**, **2F Document Control Specialist** (`agents/doc-control.md` + `docs/memory/doc-control.memory.md`), and Coffee/Snack Bar.
- **🧪 Independent QA Lab**:
  - Dedicated 4-step Testing SOP (`agents/qa-dept.md` + `/qa-pipeline`) reporting to Neon-Cat & Carbon-Cat before writing verified items into the **Boss Acceptance Checklist**.
- **🖥️ 1F Maintenance Server Room**:
  - Shipped projects live as green-LED server racks with 1-click **Hotfix Contractor** dispatch.
- **⚙️ B1 Shared Resource Pool & 🏆 Hall of Fame / Finance Ledger**:
  - Dynamically renders the live Project Lead roster with real cross-project load plaques, token/cost estimates, and Git rollback stats.
- **🖥️ Interactive Project Workbench**:
  - Gantt chart, Requirements Backlog, Bug/Hotfix & ADR Decisions, Daily Reports, Boss Acceptance Checklist, and **🗂️ 2F Document Control Archive (SSOT)**.

## 🏛️ 3F Custom-Invite Meeting Mode (`v2.6.0`)

Click **「🏛️ 会议模式」** in the topbar (or invoke `/all-hands-meeting`):

1. **Freely Pull Attendees (`随意拉人入座`)**: Toggle any combination of **Strategy Director**, **2F Doc Control**, **Neon-Cat**, **Carbon-Cat**, and any active **Project Lead** (including newly hired custom leads), or use quick presets (`🔥 全员拉满` / `🚀 核心攻坚组` / `🧪 质量发布组`).
2. **Assign Goal & Debate (`布置任务并讨论`)**: Pulled-in members visually gather around the 3F conference table (leaving a `"🏛️ 去3F开会了"` badge on their 2F desks) and debate trade-offs, risks, and implementation paths from their role perspectives.
3. **Editable Minutes & Action Items (`双喵纪要 & 每人待办`)**: Neon-Cat and Carbon-Cat draft editable **Meeting Minutes** plus an editable **per-attendee Action Item list**.
4. **Dismiss & Return to Work (`🚀 散会：归档纪要并让他们回去干活`)**: One click archives the minutes to **2F Doc Control (`Minutes`)**, dispatches each action item via `dismiss_meeting_and_dispatch`, and sends everyone straight back to their workstations in `working` status.

## 👥 Dynamic Project Lead Roster (`v2.5.0+`)

- **Hire (`➕ 招主管`)**: Add new custom Project Leads (e.g., `AI 算法主管`, `增长主管`) to any project floor with Mac or RTX 5090 rigs.
- **Direct Dispatch (`📋 老大直派任务`)**: Click any lead to assign or update tasks directly from the Boss.
- **Dismiss (`🚪 解雇主管`)**: Remove unneeded leads via `manage_department_roster` (guarded to keep at least 1 active lead per project).

## 🛤️ Dual-Track Workflow

- **🚀 Fast Lane (`热修快车道`)**: Small tweaks & hotfixes → Project Lead / 1 Contractor → Quick smoke check → Done (skips Strategy Director & heavy 4-step QA).
- **🏛️ Heavy Track (`重型立项全流程`)**: Major projects → Plan approval → Contractors → Independent QA 4-step SOP → Dual-Cat review → Doc Control archive → Boss Acceptance Checklist.

## 🧰 Built-in Skills & MCP Server (28 Tools)

| Skill | Purpose |
| :--- | :--- |
| `/boss-order` | Issue a new Boss directive and route via Fast Lane or Heavy Track |
| `/office-view` | Open the interactive 4-floor Pixel HQ MCP App |
| `/all-hands-meeting` | Custom-invite 3F meeting, debate, minutes, and return-to-work task dispatch |
| `/review-plan` | Review and approve Master Plans in the Boss Inbox |
| `/hire-contractor` | Dispatch a path-fenced, step-budgeted ephemeral contractor |
| `/qa-pipeline` | Run the Independent QA Dept 4-step SOP and Dual-Cat review |
| `/executive-review` | Summon the On-Demand Strategy Director for high-level ROI/risk review |
| `/doc-control` | Publish and version-control PRD/API/SOP/Minutes in 2F Doc Control SSOT |
| `/daily-report` | Compile per-project Daily Reports into the 3F Conference Room |
| `/accept-delivery` | Final Boss sign-off and transition to 1F Maintenance Server Room |

**Security & Concurrency Built-in**: Path traversal (`../`) & prefix-collision guard, Shell write escape guard, `O_EXCL` lockfiles with 60s TTL, atomic JSON writes, `dismissed` contractor termination guard, and Git Blackbox Rollback (`rollback_contractor`).

## 🚀 Install & Push to GitHub

```bash
agy plugin validate --strict .
git init -b main
git add .
git commit -m "feat: release Pixel HQ v2.6.0"
git remote add origin https://github.com/miaire/pixel-hq.git
git push -u origin main
agy plugin install https://github.com/miaire/pixel-hq
```

## 📄 License

MIT © [miaire](https://github.com/miaire/pixel-hq)
