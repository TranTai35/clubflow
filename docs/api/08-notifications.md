# Notifications

In-app notifications for applicants (C11). The API creates them; nothing else
creates them:

- when the schedule is confirmed — one per scheduled application (`kind`
  `interview`): the date, time and room;
- when a result is published — one for that application (`kind` `result`).

There is no e-mail: the notification is only shown in the app.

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
