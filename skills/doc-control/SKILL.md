---
name: doc-control
description: Ask the 2F Document Control Specialist to write, standardize, version, and archive project documentation into the Project Workbench Docs Registry.
---

# Document Control Workflow (`/doc-control`)

1. Call `get_hq_state` to check the project's latest requirements, daily reports, QA reports, and decisions.
2. Write or reorganize the requested document (PRD, API spec, SOP, changelog, release note, or meeting minutes).
3. Call `publish_project_doc` to log the document version, category, summary, and path into the project's **🗂️ 文控档案** tab.
