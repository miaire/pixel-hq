---
name: hire-contractor
description: >-
  Hire an ephemeral contractor subagent under a strict Work Order Contract (allowedPaths + maxToolCalls), inspect their output, and dismiss them upon verification. Use when running /hire-contractor or outsourcing heavy work.
---

1. Call `hire_contractor` with `projectId`, `departmentId`, `label`, `task`, `allowedPaths`, and `maxToolCalls`.
2. Spawn `contractor-worker` via `invoke_subagent` with the Work Order details.
3. After `submit_contractor_work`, verify the output and call `inspect_and_dismiss_contractor(verdict: "ok" | "rework")`.
