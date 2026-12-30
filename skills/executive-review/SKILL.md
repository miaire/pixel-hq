---
name: executive-review
description: Conduct a high-level, Boss-perspective executive review of Pixel HQ projects, clarifying what leadership should see, focus on, and prioritize without diving into low-level details.
---

# Executive Strategic Review (`/executive-review`)

1. Call `get_hq_state` to inspect the portfolio of active (2F) and maintained (1F) projects, finance ledger, and QA/acceptance pipeline.
2. Step back to the **executive altitude** and evaluate:
   - **Boss Focus Metrics**: Which 3 KPIs matter right now (and which noise should be hidden)?
   - **Portfolio Direction**: For each project, decide **Double Down / Keep Steady / Defer / Pause**.
   - **ROI Check**: Are compute and contractor efforts aligned with core business value?
3. Call `submit_executive_review` to record the strategic brief and broadcast directional guidance to Neon-Cat, Carbon-Cat, and project managers.
