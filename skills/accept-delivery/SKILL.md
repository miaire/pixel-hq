---
name: accept-delivery
description: >-
  Sign off final acceptance or request rework for completed project floors in the Boss's Top-Floor Approval Inbox. Use when the user runs /accept-delivery.
---

1. Call `get_hq_state` to review deliverables and verify all contractors on the floor have been inspected and dismissed.
2. Call `sign_off_acceptance(projectId, verdict, notes)`.
