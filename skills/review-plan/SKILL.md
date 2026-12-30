---
name: review-plan
description: >-
  Review and approve pending project Master Plans in the Boss's Top-Floor Approval Inbox. Use when the user runs /review-plan.
---

1. Call `get_hq_state` and `review_master_plan(projectId, decision, feedback)`.
2. For approved projects, dispatch Client Leads and hire ephemeral contractors via `hire_contractor` + `invoke_subagent(contractor-worker)`.
