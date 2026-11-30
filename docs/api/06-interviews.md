# Interviews and assessments

Step C10. An interview exists once the schedule is confirmed: one per
shortlisted application, with one interviewer (brief, scope). An interviewer sees
only the interviews assigned to them, the CVs of those applications, and never
the internal screening note. They submit one assessment per interview.

The interview id is the application id (`A01`), because an application has at
most one interview.

## The interview object

| Field | Type | Meaning |
| --- | --- | --- |
| `applicationId` | string | `A01`, … |
| `applicant` | object | `id`, `name` |
| `position` | object | `id`, `title` |
| `date`, `start`, `end` | strings | from the confirmed schedule |
| `room` | object | `id`, `name` |
| `interviewer` | object | `id`, `name` |
| `assessment` | object or `null` | `score` (1–5), `recommendation` (`pass` or `fail`), `comments`, `submittedAt` |
| `result` | object or `null` | the Executive's decision (`decision`, `publishedAt`); always `null` for an interviewer |

`GET /api/interviews/:applicationId` adds `application`: `studentId`, `email`,
`phone`, `faculty`, `statement`, `cv` (`fileName`, `size`). The CV file itself is
`GET /api/applications/:id/cv` ([03-applications.md](03-applications.md)).

## GET /api/interviews

- **Who may call it:** interviewer (their own interviews), executive (all).
- **Success:** `200` with `items`, ordered by start time then application id.
  Before the schedule is confirmed the list is empty.
- **Errors:** `401`; `403` for an applicant.

### Example — the Content interviewer's interviews

```http
GET /api/interviews
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"applicationId": "A01", "applicant": {"id": "u-studenta", "name": "Student A"}, "position": {"id": "pos-content", "title": "Content"}, "date": "2026-12-09", "start": "09:00", "end": "09:20", "room": {"id": "room-a", "name": "Room A (Media Lab)"}, "interviewer": {"id": "u-int-content", "name": "Trần Minh Khoa"}, "assessment": null, "result": null}, {"applicationId": "A03", "applicant": {"id": "u-studentb", "name": "Lê Thu Hà"}, "position": {"id": "pos-content", "title": "Content"}, "date": "2026-12-09", "start": "09:20", "end": "09:40", "room": {"id": "room-a", "name": "Room A (Media Lab)"}, "interviewer": {"id": "u-int-content", "name": "Trần Minh Khoa"}, "assessment": null, "result": null}]}
```

### Example — an applicant may not list interviews

```http
GET /api/interviews
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

## GET /api/interviews/:applicationId

- **Who may call it:** the interviewer assigned to it; executive.
- **Success:** `200` with `interview`, including `application`.
- **Errors:** `401`; `403` (another interviewer's interview, or an applicant);
  `404` (no interview for this application).

### Example — the Content interviewer opens A01

```http
GET /api/interviews/A01
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"interview": {"applicationId": "A01", "applicant": {"id": "u-studenta", "name": "Student A"}, "position": {"id": "pos-content", "title": "Content"}, "date": "2026-12-09", "start": "09:00", "end": "09:20", "room": {"id": "room-a", "name": "Room A (Media Lab)"}, "interviewer": {"id": "u-int-content", "name": "Trần Minh Khoa"}, "assessment": null, "result": null, "application": {"studentId": "24120001", "email": "studenta@clubflow.test", "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "cv": {"fileName": "student-a-cv.pdf", "size": 182340}}}}
```

### Example — the Communications interviewer cannot open A01

```http
GET /api/interviews/A01
Authorization: Bearer {{token:int-comms}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

### Example — no interview for this application

```http
GET /api/interviews/A06
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "NOT_FOUND", "message": "There is no interview for A06.", "details": {}}}
```

### Example — the assigned interviewer downloads the CV (`GET /api/applications/:id/cv`)

```http
GET /api/applications/A01/cv
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/pdf
```

### Example — another interviewer cannot (`GET /api/applications/:id/cv`)

```http
GET /api/applications/A01/cv
Authorization: Bearer {{token:int-comms}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

## POST /api/interviews/:applicationId/assessment

One assessment for each interview (brief, scope).

- **Who may call it:** the interviewer assigned to it.
- **Body (JSON):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `score` | number | yes | a whole number 1–5 |
| `recommendation` | string | yes | `pass` or `fail` |
| `comments` | string | yes | 1–1000 characters |

- **Success:** `201` with `assessment`: `applicationId`, `interviewer` (`id`,
  `name`), `score`, `recommendation`, `comments`, `submittedAt`.
- **Errors:** `400`; `401`; `403` (not the assigned interviewer); `404`;
  `409 ALREADY_ASSESSED` (an assessment exists; it cannot be replaced).

### Example — rules broken

```http
POST /api/interviews/A01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{"score": 7, "recommendation": "maybe", "comments": ""}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": {"score": "Give a score from 1 to 5.", "recommendation": "Choose pass or fail.", "comments": "Write your comments (at most 1000 characters)."}}}
```

### Example — assess A01

```http
POST /api/interviews/A01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{"score": 4, "recommendation": "pass", "comments": "Clear writing samples; answered the deadline questions well."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"assessment": {"applicationId": "A01", "interviewer": {"id": "u-int-content", "name": "Trần Minh Khoa"}, "score": 4, "recommendation": "pass", "comments": "Clear writing samples; answered the deadline questions well.", "submittedAt": "…"}}
```

### Example — a second assessment is refused

```http
POST /api/interviews/A01/assessment
Authorization: Bearer {{token:int-content}}
Content-Type: application/json

{"score": 5, "recommendation": "pass", "comments": "Second try."}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "ALREADY_ASSESSED", "message": "A01 already has an assessment.", "details": {}}}
```

### Example — assess A02

```http
POST /api/interviews/A02/assessment
Authorization: Bearer {{token:int-comms}}
Content-Type: application/json

{"score": 2, "recommendation": "fail", "comments": "Little experience with posting calendars yet."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"assessment": {"applicationId": "A02", "interviewer": {"id": "u-int-comms", "name": "Võ Thanh Tâm"}, "score": 2, "recommendation": "fail", "comments": "Little experience with posting calendars yet.", "submittedAt": "…"}}
```

### Example — the Executive sees every interview

```http
GET /api/interviews
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"applicationId": "A01", "applicant": {…}, "position": {…}, "date": "2026-12-09", "start": "09:00", "end": "09:20", "room": {…}, "interviewer": {…}, "assessment": …, "result": null}, …]}
```

`assessment` is the object shown above once submitted (A01, A02), `null` for the
interviews not assessed yet (A03, A04, A05). The answer lists A01, A05, A03,
A04, A02: by start time, then by id.

## Changes

- 2026-11-30 — first version, before any front-end code.
- 2026-11-30 — the human-readable values are English again (prompt 5 in `brief.md`: the team wants one language, the documents' language). Commit `bf15e79` had made them Vietnamese (prompt 4); this reverts its values. Field names, `code` values, status values and paths never changed.
