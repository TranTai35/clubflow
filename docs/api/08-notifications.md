# Notifications

In-app notifications for applicants (C11). The API creates them; nothing else
creates them:

- when the schedule is confirmed — one per scheduled application (`kind`
  `interview`): the date, time and room;
- when a result is published — one for that application (`kind` `result`).

There is no e-mail: the notification is only shown in the app.

## Before you start

Notifications are created by the API: one per scheduled application when the schedule is confirmed, one per result that is published. The seed has none. So this file confirms a schedule, then records and publishes the results of A01 and A02 (`n-6` and `n-7`), with the same requests as in `05-schedule.md`, `06-interviews.md` and `07-results.md` (answers shortened to `…`). Each file then runs on its own, on a fresh seed.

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

{"application": {"id": "A01", …}}
```

### Example — publish A01

```http
POST /api/applications/A01/result/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", …}}
```

### Example — record Fail for A02

```http
PUT /api/applications/A02/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "fail"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", …}}
```

### Example — publish A02

```http
POST /api/applications/A02/result/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", …}}
```

## The notification object

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | `n-1`, `n-2`, … |
| `applicationId` | string | the application it is about |
| `kind` | string | `interview` or `result` |
| `message` | string | one sentence to show |
| `createdAt` | string | ISO 8601 moment |
| `read` | boolean | `false` until the applicant marks it read |

## GET /api/notifications

- **Who may call it:** applicant (their own only).
- **Success:** `200` with `items`, newest first.
- **Errors:** `401`; `403` for the other roles.

### Example — Student A's notifications

```http
GET /api/notifications
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"id": "n-7", "applicationId": "A02", "kind": "result", "message": "The result of your application for Communications (A02) is published: not selected.", "createdAt": "…", "read": false}, {"id": "n-6", "applicationId": "A01", "kind": "result", "message": "The result of your application for Content (A01) is published: passed.", "createdAt": "…", "read": false}, …]}
```

### Example — the Executive has no notifications endpoint

```http
GET /api/notifications
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

## POST /api/notifications/:id/read

Marks one notification read.

- **Who may call it:** the applicant who owns it.
- **Body:** none.
- **Success:** `200` with `notification`, `read` `true`.
- **Errors:** `401`; `403` (someone else's); `404`.

### Example — mark n-6 read

```http
POST /api/notifications/n-6/read
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"notification": {"id": "n-6", "applicationId": "A01", "kind": "result", "message": "The result of your application for Content (A01) is published: passed.", "createdAt": "…", "read": true}}
```

### Example — another applicant's notification

```http
POST /api/notifications/n-6/read
Authorization: Bearer {{token:studentB}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

### Example — no such notification

```http
POST /api/notifications/n-99/read
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "NOT_FOUND", "message": "There is no notification n-99.", "details": {}}}
```

## Changes

- 2026-11-30 — first version, before any front-end code.
- 2026-11-30 — the human-readable values are English again (prompt 5 in `brief.md`: the team wants one language, the documents' language). Commit `bf15e79` had made them Vietnamese (prompt 4); this reverts its values. Field names, `code` values, status values and paths never changed.
- 2026-12-02 — added the section 'Before you start': the file confirms a schedule, submits the assessments and publishes the results of A01 and A02 first, so `n-6` exists and it runs on its own on a fresh seed (rubric, criterion 1). No value of the contract changed.
