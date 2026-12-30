---
name: qa-pipeline
description: Execute the Independent QA Testing Department's 4-step SOP, report to Neon-Cat & Carbon-Cat for Dual-Cat Review, and write verified requirements into the Boss's Acceptance Checklist.
---

# Independent QA & Acceptance Pipeline (`/qa-pipeline`)

1. **Submit to QA (`submit_for_qa`)**: R&D submits a completed requirement into the Independent QA Testing Department queue.
2. **Run 4-Step Testing SOP (`submit_qa_report`)**: `qa-dept` executes Unit/API, E2E, Edge/Security, and Regression checks and submits `verdict: "passed"` or `"failed"` to Neon-Cat & Carbon-Cat.
3. **Dual-Cat Review (`dual_cat_review_to_acceptance`)**: Neon-Cat (completeness) and Carbon-Cat (risk/quality) review the QA report; if approved, the item is written into the **Boss Acceptance Checklist**.
4. **Boss Final Acceptance (`sign_off_acceptance_item`)**: Boss reviews the verified item in the Acceptance Checklist and signs off (`accepted` or `rework`).
