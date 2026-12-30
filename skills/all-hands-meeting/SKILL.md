---
name: all-hands-meeting
description: Convene a custom-invite 3F Conference Room meeting where the Boss pulls any chosen members (Strategy Director, Project Leads, QA, Doc Control, Neon/Carbon) into the room, assigns goals/tasks, runs a multi-perspective discussion, records Meeting Minutes, and dismisses everyone back to their workstations with dispatched action items.
---

# Custom-Invite Meeting & Dispatch Mode (`/all-hands-meeting`)

1. **Pull Attendees into 3F**: Ask or confirm which members the Boss wants in the 3F Conference Room (`director`, `docControl`, specific active Project Leads, `neon`, `carbon`) along with the **Goal / Task (`goal`)** and target `projectId`.
2. **Convene & Discuss**: Call `convene_all_hands_meeting(goal, projectId, attendees, discussion, conclusion, minutes, actionItems, keepOpen: true)` so the chosen members gather around the 3F table and debate trade-offs, risks, and implementation paths.
3. **Record Minutes & Action Items**: Have **Neon-Cat & Carbon-Cat** draft crisp **Meeting Minutes (`minutes`)** plus a concrete per-attendee **`actionItems`** list for the Boss to review.
4. **Dismiss & Return to Work**: Once the Boss approves, call `dismiss_meeting_and_dispatch(meetingId, projectId, minutes, actionItems, archiveMinutes: true)` to archive the minutes into 2F **🗂️ 文控档案** (`Minutes`) and send every attendee back to their workstation with their newly assigned task active.
