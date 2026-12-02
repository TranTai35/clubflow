# Results

Step C11. After the interviews, the Executive records **Pass** or **Fail** for
each application that has an interview in the confirmed schedule, then publishes
it. Publishing shows the result on that application to the applicant and sends
them an in-app notification ([08-notifications.md](08-notifications.md)). Each
application gets its own result: A01 and A02 are decided separately.

A recorded result can be changed until it is published; a published result
cannot change.

## Before you start

A result belongs to an application that has an interview in the confirmed schedule, and the seed has none. So this file builds the schedule first, with the same requests as in `03-applications.md`, `04-campaign.md` and `05-schedule.md` (answers shortened to `…`), and the two assessments of `06-interviews.md`. Each file then runs on its own, on a fresh seed.

### Example — shortlist A01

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

### Example — shortlist A02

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

### Example — close the campaign

```http
POST /api/campaign/close
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "phase": "closed", …}}
```

### Example — generate the draft

```http
POST /api/schedule/generate
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"date": "2026-12-09", "windowStart": "09:00", "windowEnd": "11:00", "duration": 20}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {…}}
```

### Example — resolve the conflict of A02

```http
POST /api/schedule/rows/A02/resolve
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {…}}
```

### Example — assign a slot to A05

```http
PUT /api/schedule/rows/A05
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"start": "09:00", "interviewerId": "u-int-events", "roomId": "room-b"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {…}}
```

### Example — save the draft

```http
POST /api/schedule/save
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {…}}
```

### Example — confirm the schedule

```http
POST /api/schedule/confirm
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {…}}
```

### Example — assess A01

```http
POST /api/interviews/A01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{"score": 4, "recommendation": "pass", "comments": "Clear writing samples."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"assessment": {…}}
```

### Example — assess A02

```http
POST /api/interviews/A02/assessment
Authorization: Bearer {{token:int-comms}}
Content-Type: application/json

{"score": 2, "recommendation": "fail", "comments": "Little experience yet."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"assessment": {…}}
```

## PUT /api/applications/:id/result

Records (or changes) the decision; the applicant does not see it yet.

- **Who may call it:** executive.
- **Body (JSON):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `decision` | string | yes | `pass` or `fail` |

- **Success:** `200` with `application`, the Executive's detail
  ([03-applications.md](03-applications.md)); `result` is
  `{"decision": …, "publishedAt": null}`.
- **Errors:** `400`; `401`; `403`; `404`;
  `409 SCHEDULE_NOT_CONFIRMED` (before the schedule is confirmed);
  `409 NOT_SCHEDULED` (the application has no interview in the confirmed
  schedule, e.g. it was rejected at CV screening);
  `409 RESULT_PUBLISHED` (the result is already published).

### Example — a decision that does not exist

```http
PUT /api/applications/A01/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "maybe"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": {"decision": "Choose pass or fail."}}}
```

### Example — record Pass for A01

```http
PUT /api/applications/A01/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "pass"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": {"date": "2026-12-09", "start": "09:00", "end": "09:20", "room": "Room A (Media Lab)"}, "result": {"decision": "pass", "publishedAt": null}, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}, "note": "…"}}
```

### Example — Student A does not see an unpublished result

```http
GET /api/applications/A01
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": {"date": "2026-12-09", "start": "09:00", "end": "09:20", "room": "Room A (Media Lab)"}, "result": null, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}}}
```

### Example — an application rejected at CV screening has no interview

```http
PUT /api/applications/A06/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "fail"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "NOT_SCHEDULED", "message": "A06 has no interview in the confirmed schedule.", "details": {}}}
```

## POST /api/applications/:id/result/publish

Publishes the recorded decision and notifies the applicant.

- **Who may call it:** executive.
- **Body:** none.
- **Success:** `200` with `application`; `result.publishedAt` is set.
- **Errors:** `401`; `403`; `404`; `409 NO_DECISION` (nothing recorded yet);
  `409 RESULT_PUBLISHED` (already published).

### Example — nothing recorded for A02 yet

```http
POST /api/applications/A02/result/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "NO_DECISION", "message": "Record Pass or Fail for A02 before publishing.", "details": {}}}
```

### Example — publish A01

```http
POST /api/applications/A01/result/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": {…}, "result": {"decision": "pass", "publishedAt": "…"}, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}, "note": "…"}}
```

### Example — a published result cannot change

```http
PUT /api/applications/A01/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "fail"}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "RESULT_PUBLISHED", "message": "The result of A01 is published and cannot change.", "details": {}}}
```

### Example — record and publish Fail for A02 (A01 does not change)

```http
PUT /api/applications/A02/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "fail"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:20:00+07:00", "status": "shortlisted", "interview": {…}, "result": {"decision": "fail", "publishedAt": null}, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}, "note": ""}}
```

```http
POST /api/applications/A02/result/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:20:00+07:00", "status": "shortlisted", "interview": {…}, "result": {"decision": "fail", "publishedAt": "…"}, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}, "note": ""}}
```

### Example — Student A sees both results, each on its own application

```http
GET /api/applications
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": {…}, "result": {"decision": "pass", "publishedAt": "…"}}, {"id": "A02", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:20:00+07:00", "status": "shortlisted", "interview": {…}, "result": {"decision": "fail", "publishedAt": "…"}}]}
```

## Changes

- 2026-11-30 — first version, before any front-end code.
- 2026-11-30 — the human-readable values are English again (prompt 5 in `brief.md`: the team wants one language, the documents' language). Commit `bf15e79` had made them Vietnamese (prompt 4); this reverts its values. Field names, `code` values, status values and paths never changed.
- 2026-12-02 — added the section 'Before you start': the file confirms a schedule and submits the assessments of A01 and A02 first, so it runs on its own on a fresh seed (rubric, criterion 1). No value of the contract changed.
