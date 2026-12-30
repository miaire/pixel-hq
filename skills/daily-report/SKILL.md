---
name: daily-report
description: Convene the Top-Floor Conference Room Daily Report meeting and submit or review per-project daily progress reports with Carbon-Cat QA annotations.
---

# Daily Report Workflow (`/daily-report`)

1. Call `get_hq_state` to inspect all active (2F) and maintenance (1F) projects.
2. For each project, call `submit_daily_report` with:
   - `completed`: concrete items shipped today
   - `inProgress`: active work & on-site contractors
   - `tomorrowPlan`: next priorities
   - `blockers`: any items needing Boss sign-off
   - `carbonQaNote`: Carbon-Cat's QA risk & cost note
3. Open `open_pixel_office` on the **3F Executive Conference Room** so the Boss can review and stamp `✅ 已阅` or `🔥 加急`.
