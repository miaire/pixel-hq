---
name: boss-order
description: >-
  Issue strategic orders as the Boss to Hajimi Foreman #1, creating project floors and drafting Master Plans for approval. Use when the user gives new orders or runs /boss-order.
---

1. Call `create_project` for each distinct project.
2. Call `open_pixel_office` to open Pixel Tower HQ.
3. Draft Master Plans specifying which tasks will be outsourced to ephemeral contractors, then call `submit_master_plan`.
