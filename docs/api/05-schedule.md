# Schedule

Steps C8 (generate and adjust a draft) and C9 (approve and confirm). There is one
schedule for the campaign. Only **shortlisted** applications are scheduled
(brief, scope 5).

## Before you start

The seed leaves A01 and A02 as `submitted`, and the schedule only places
shortlisted applications. So this file shortlists them first, with the same
requests as in `03-applications.md`, and closes the campaign, as in
`04-campaign.md`. Each file then runs on its own, on a fresh seed.

### Example — shortlist A01 for the schedule

```http
PATCH /api/applications/A01/status
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"status": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "status": "shortlisted", …}}
```

### Example — shortlist A02 for the schedule

```http
PATCH /api/applications/A02/status
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"status": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "status": "shortlisted", …}}
```

### Example — close the campaign for the schedule

```http
POST /api/campaign/close
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "phase": "closed", …}}
```

## How a draft is made and checked

*Generate* takes the shortlisted applications in id order. For each one it tries
the times of the window from the earliest, in steps of the slot duration, and
takes the first time at which

1. the time is inside one of the slots the applicant chose,
2. an interviewer assigned to the application's position is available and not
   already given another interview at that time, and
3. one of the campaign's rooms is not already used at that time.

Each application is placed on its own, so two applications of the same student
can land on the same time. After placing them all, and after every change, the
API checks the whole draft for overlaps of the same **applicant**, the same
**interviewer** or the same **room**.

| Row `status` | Meaning | `reason` |
| --- | --- | --- |
| `proposed` | a valid assignment | `null` |
| `unassigned` | no time, interviewer or room could be found; the application is not rejected | why, e.g. *No room is free at a time when the applicant and a Event Operations interviewer are both available.* |
| `conflict` | the assignment overlaps another one | what overlaps, e.g. *Student A also has A02 at 09:00–09:20.*; `conflictsWith` lists the other application ids |

*Edit* and *+ Assign Slot* send `PUT /api/schedule/rows/:applicationId`.
*Resolve* sends `POST …/resolve`: the API moves the row to the first time that
breaks no rule and overlaps nothing. *Save Changes* sends `POST /api/schedule/save`.
*Export* is done by the front end from the rows it received.

## The schedule object

| Field | Type | Meaning |
| --- | --- | --- |
| `status` | string | `none` (never generated), `draft`, or `confirmed` |
| `parameters` | object or `null` | `date`, `windowStart`, `windowEnd`, `duration` of the last generation |
| `rows` | list | one per shortlisted application: `applicationId`, `applicant` (`id`, `name`), `position` (`id`, `title`), `start`, `end` (`HH:MM` or `null`), `interviewer` (`id`, `name`, or `null`), `room` (`id`, `name`, or `null`), `status`, `reason`, `conflictsWith` |
| `savedAt` | string or `null` | when *Save Changes* last stored the draft |
| `confirmedAt` | string or `null` | when the schedule was confirmed |
| `hasUnsavedChanges` | boolean | the draft changed since the last save |

## GET /api/schedule

- **Who may call it:** executive.
- **Success:** `200` with `schedule`.
- **Errors:** `401`, `403`.

### Example — before anything is generated

```http
GET /api/schedule
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "none", "parameters": null, "rows": [], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": false}}
```

## POST /api/schedule/generate

Makes a new draft, replacing the current one. The duration becomes the
campaign's slot duration (the same value as in the interview setup).

- **Who may call it:** executive.
- **Body (JSON):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `date` | string `YYYY-MM-DD` | yes | the campaign's interview date (one date per campaign) |
| `windowStart` | string `HH:MM` | yes | 07:00–20:00 |
| `windowEnd` | string `HH:MM` | yes | later than `windowStart`, at most 20:00 |
| `duration` | number | yes | `15`, `20` or `30` |

- **Success:** `200` with `schedule`, `status` `draft`.
- **Errors:** `400`; `409 SCHEDULE_CONFIRMED` once confirmed; `401`; `403`.

### Example — a window that cannot work

```http
POST /api/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"date": "2026-12-10", "windowStart": "11:00", "windowEnd": "09:00", "duration": 25}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": {"date": "Interviews are on the campaign's interview date, 2026-12-09.", "windowEnd": "The end must be later than the start.", "duration": "Choose 15, 20 or 30 minutes."}}}
```

### Example — generate the draft (A01 and A02 land on the same time)

```http
POST /api/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"date": "2026-12-09", "windowStart": "09:00", "windowEnd": "11:00", "duration": 20}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", "parameters": {"date": "2026-12-09", "windowStart": "09:00", "windowEnd": "11:00", "duration": 20}, "rows": [
  {"applicationId": "A01", "applicant": {"id": "u-studenta", "name": "Student A"}, "position": {"id": "pos-content", "title": "Content"}, "start": "09:00", "end": "09:20", "interviewer": {"id": "u-int-content", "name": "Trần Minh Khoa"}, "room": {"id": "room-a", "name": "Room A (Media Lab)"}, "status": "conflict", "reason": "Student A also has A02 at 09:00–09:20.", "conflictsWith": ["A02"]},
  {"applicationId": "A02", "applicant": {"id": "u-studenta", "name": "Student A"}, "position": {"id": "pos-comms", "title": "Communications"}, "start": "09:00", "end": "09:20", "interviewer": {"id": "u-int-comms", "name": "Võ Thanh Tâm"}, "room": {"id": "room-b", "name": "Room B (Meeting Room)"}, "status": "conflict", "reason": "Student A also has A01 at 09:00–09:20.", "conflictsWith": ["A01"]},
  {"applicationId": "A03", "applicant": {"id": "u-studentb", "name": "Lê Thu Hà"}, "position": {"id": "pos-content", "title": "Content"}, "start": "09:20", "end": "09:40", "interviewer": {"id": "u-int-content", "name": "Trần Minh Khoa"}, "room": {"id": "room-a", "name": "Room A (Media Lab)"}, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A04", "applicant": {"id": "u-studentc", "name": "Phạm Quốc Bảo"}, "position": {"id": "pos-comms", "title": "Communications"}, "start": "09:20", "end": "09:40", "interviewer": {"id": "u-int-comms", "name": "Võ Thanh Tâm"}, "room": {"id": "room-b", "name": "Room B (Meeting Room)"}, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A05", "applicant": {"id": "u-studentd", "name": "Đỗ Đức Thắng"}, "position": {"id": "pos-events", "title": "Event Operations"}, "start": null, "end": null, "interviewer": null, "room": null, "status": "unassigned", "reason": "No room is free at a time when the applicant and a Event Operations interviewer are both available.", "conflictsWith": []}
], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": true}}
```

## POST /api/schedule/confirm

*Approve & Confirm Schedule.* Allowed only when applications are closed, no
application is still `submitted`, the draft exists, and every row is
`proposed` (brief, scope 5). After it, the campaign, the applications and the
schedule are read-only, and each applicant and interviewer sees their confirmed
interviews.

- **Who may call it:** executive.
- **Body:** none.
- **Success:** `200` with `schedule`, `status` `confirmed`.
- **Errors:** `409 NO_DRAFT` (nothing generated); `409 SCHEDULE_NOT_READY` —
  `details` names what blocks it: `campaign` when applications are still open,
  and one key per application that is still `submitted`, `unassigned` or in
  `conflict`; `409 SCHEDULE_CONFIRMED` when already confirmed; `401`; `403`.

### Example — refused: two conflicts and one unassigned application

```http
POST /api/schedule/confirm
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "SCHEDULE_NOT_READY", "message": "The schedule cannot be confirmed yet.", "details": {"A01": "Conflict: Student A also has A02 at 09:00–09:20.", "A02": "Conflict: Student A also has A01 at 09:00–09:20.", "A05": "Unassigned: No room is free at a time when the applicant and a Event Operations interviewer are both available."}}}
```

## POST /api/schedule/rows/:applicationId/resolve

*Resolve* a conflict: moves this row to the first valid time, interviewer and
room that overlap nothing.

- **Who may call it:** executive.
- **Body:** none.
- **Success:** `200` with `schedule`.
- **Errors:** `404` (no row for this application); `409 NO_DRAFT`;
  `409 NOT_IN_CONFLICT` (the row is not in conflict — use *Edit*);
  `409 NO_FREE_SLOT` (nothing valid is free; widen the window or the setup);
  `409 SCHEDULE_CONFIRMED`; `401`; `403`.

### Example — A03 has no conflict

```http
POST /api/schedule/rows/A03/resolve
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "NOT_IN_CONFLICT", "message": "A03 is not in conflict. Use Edit to change it.", "details": {}}}
```

### Example — resolve A02 (it moves to 09:40, A01 is no longer in conflict)

```http
POST /api/schedule/rows/A02/resolve
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", "parameters": {…}, "rows": [
  {"applicationId": "A01", "applicant": {…}, "position": {…}, "start": "09:00", "end": "09:20", "interviewer": {…}, "room": {…}, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A02", "applicant": {…}, "position": {…}, "start": "09:40", "end": "10:00", "interviewer": {"id": "u-int-comms", "name": "Võ Thanh Tâm"}, "room": {"id": "room-a", "name": "Room A (Media Lab)"}, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A03", "applicant": {…}, "position": {…}, "start": "09:20", "end": "09:40", "interviewer": {…}, "room": {…}, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A04", "applicant": {…}, "position": {…}, "start": "09:20", "end": "09:40", "interviewer": {…}, "room": {…}, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A05", "applicant": {…}, "position": {…}, "start": null, "end": null, "interviewer": null, "room": null, "status": "unassigned", "reason": "…", "conflictsWith": []}
], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": true}}
```

## PUT /api/schedule/rows/:applicationId

*Edit* a row, or *+ Assign Slot* to an unassigned one. The API checks the
values, then rechecks the whole draft: the answer can make this row (and the
rows it touches) `proposed` or `conflict`.

- **Who may call it:** executive.
- **Body (JSON):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `start` | string `HH:MM` | yes | inside the window; the interview (start + duration) fits inside one of the applicant's chosen slots |
| `interviewerId` | string | yes | an interviewer assigned to the application's position, available for the whole interview |
| `roomId` | string | yes | one of the campaign's rooms (interview setup) |

- **Success:** `200` with `schedule`.
- **Errors:** `400` — one message per field; `404`; `409 NO_DRAFT`;
  `409 SCHEDULE_CONFIRMED`; `401`; `403`.

### Example — values that break the rules

```http
PUT /api/schedule/rows/A04
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"start": "10:00", "interviewerId": "u-int-content", "roomId": "room-c"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": {"start": "Phạm Quốc Bảo is available 09:00–10:00 only.", "interviewerId": "Trần Minh Khoa does not interview for Communications.", "roomId": "Room C (Studio) is not one of the campaign's rooms."}}}
```

### Example — + Assign Slot for A05

```http
PUT /api/schedule/rows/A05
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"start": "09:00", "interviewerId": "u-int-events", "roomId": "room-b"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", "parameters": {…}, "rows": [
  {"applicationId": "A01", "applicant": {…}, "position": {…}, "start": "09:00", "end": "09:20", "interviewer": {…}, "room": {…}, "status": "proposed", "reason": null, "conflictsWith": []},
  …
], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": true}}
```

### Example — an edit that creates an overlap

A04 is moved to 09:40, when its interviewer already interviews A02.

```http
PUT /api/schedule/rows/A04
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"start": "09:40", "interviewerId": "u-int-comms", "roomId": "room-b"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", "parameters": {…}, "rows": [
  {"applicationId": "A01", "applicant": {…}, "position": {…}, "start": "09:00", "end": "09:20", "interviewer": {…}, "room": {…}, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A02", "applicant": {…}, "position": {…}, "start": "09:40", "end": "10:00", "interviewer": {…}, "room": {…}, "status": "conflict", "reason": "Võ Thanh Tâm also interviews A04 at 09:40–10:00.", "conflictsWith": ["A04"]},
  {"applicationId": "A03", "applicant": {…}, "position": {…}, "start": "09:20", "end": "09:40", "interviewer": {…}, "room": {…}, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A04", "applicant": {…}, "position": {…}, "start": "09:40", "end": "10:00", "interviewer": {…}, "room": {…}, "status": "conflict", "reason": "Võ Thanh Tâm also interviews A02 at 09:40–10:00.", "conflictsWith": ["A02"]},
  {"applicationId": "A05", "applicant": {…}, "position": {…}, "start": "09:00", "end": "09:20", "interviewer": {…}, "room": {…}, "status": "proposed", "reason": null, "conflictsWith": []}
], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": true}}
```

### Example — resolve A04 (back to a free time)

```http
POST /api/schedule/rows/A04/resolve
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", "parameters": {…}, "rows": [
  {"applicationId": "A01", "applicant": {…}, "position": {…}, "start": "09:00", "end": "09:20", "interviewer": {…}, "room": {…}, "status": "proposed", "reason": null, "conflictsWith": []},
  …
], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": true}}
```

## POST /api/schedule/save

*Save Changes.* Stores the draft; it is still a draft.

- **Who may call it:** executive.
- **Body:** none.
- **Success:** `200` with `schedule`: `savedAt` set, `hasUnsavedChanges` `false`.
- **Errors:** `409 NO_DRAFT`; `409 SCHEDULE_CONFIRMED`; `401`; `403`.

### Example — save the draft

```http
POST /api/schedule/save
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", "parameters": {…}, "rows": […], "savedAt": "…", "confirmedAt": null, "hasUnsavedChanges": false}}
```

### Example — confirm the schedule

```http
POST /api/schedule/confirm
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "confirmed", "parameters": {…}, "rows": […], "savedAt": "…", "confirmedAt": "…", "hasUnsavedChanges": false}}
```

## After confirmation everything is read-only

### Example — regenerating is refused

```http
POST /api/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"date": "2026-12-09", "windowStart": "09:00", "windowEnd": "11:00", "duration": 20}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "SCHEDULE_CONFIRMED", "message": "The schedule is confirmed and can no longer change.", "details": {}}}
```

### Example — editing a row is refused

```http
PUT /api/schedule/rows/A01
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"start": "09:20", "interviewerId": "u-int-content", "roomId": "room-a"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "SCHEDULE_CONFIRMED", "message": "The schedule is confirmed and can no longer change.", "details": {}}}
```

### Example — the interview setup is read-only (`PUT /api/interview-setup`)

```http
PUT /api/interview-setup
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"slotDuration": 30, "roomIds": ["room-a"], "interviewers": []}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "CAMPAIGN_LOCKED", "message": "The schedule is confirmed: the campaign is read-only.", "details": {}}}
```

### Example — the campaign is read-only (`POST /api/campaign/publish`)

```http
POST /api/campaign/publish
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"name": "SAB Recruitment 2026", "hostClub": "SAB", "description": "x", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "x", "departments": []}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "CAMPAIGN_LOCKED", "message": "The schedule is confirmed: the campaign is read-only.", "details": {}}}
```

### Example — screening decisions are read-only (`PATCH /api/applications/:id/status`)

```http
PATCH /api/applications/A01/status
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"status": "rejected"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "CAMPAIGN_LOCKED", "message": "The schedule is confirmed: the campaign is read-only.", "details": {}}}
```

### Example — Student A now sees two interviews at different times

```http
GET /api/applications
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": {"date": "2026-12-09", "start": "09:00", "end": "09:20", "room": "Room A (Media Lab)"}, "result": null}, {"id": "A02", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:20:00+07:00", "status": "shortlisted", "interview": {"date": "2026-12-09", "start": "09:40", "end": "10:00", "room": "Room A (Media Lab)"}, "result": null}]}
```

## Changes

- 2026-11-30 — first version, before any front-end code.
- 2026-11-30 — the human-readable values are English again (prompt 5 in `brief.md`: the team wants one language, the documents' language). Commit `bf15e79` had made them Vietnamese (prompt 4); this reverts its values. Field names, `code` values, status values and paths never changed.
- 2026-12-02 — added the section 'Before you start': the file shortlists A01 and A02 and closes the campaign first, so it runs on its own on a fresh seed (rubric, criterion 1). No value of the contract changed.
