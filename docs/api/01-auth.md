# Auth

ClubFlow has no self-registration: the accounts of all three roles are created in
advance (brief, section 2). The demo accounts are listed in `FRONTEND.md`.

## POST /api/auth/login

Signs in with an e-mail and a password.

- **Who may call it:** public.
- **Body (JSON):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `email` | string | yes | an e-mail address, at most 254 characters |
| `password` | string | yes | 1–100 characters |

- **Success:** `200` with `token` (send it as `Authorization: Bearer <token>`) and
  `user` (`id`, `name`, `role` — `executive`, `applicant` or `interviewer`). The
  token stays valid until the user signs out on the front end; a restarted mock
  still accepts it.
- **Errors:** `400 VALIDATION_ERROR` (a field missing or not an e-mail),
  `401 INVALID_CREDENTIALS` (no account with that e-mail and password).

Signing out has no endpoint: the front end forgets the token.

### Example — Student A signs in

```http
POST /api/auth/login
Content-Type: application/json

{"email": "studenta@clubflow.test", "password": "studenta-demo"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"token": "…", "user": {"id": "u-studenta", "name": "Student A", "role": "applicant"}}
```

### Example — the Executive signs in

```http
POST /api/auth/login
Content-Type: application/json

{"email": "exec@clubflow.test", "password": "exec-demo"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"token": "…", "user": {"id": "u-exec", "name": "Lê Minh Anh", "role": "executive"}}
```

### Example — a wrong password

```http
POST /api/auth/login
Content-Type: application/json

{"email": "studenta@clubflow.test", "password": "wrong-password"}
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "INVALID_CREDENTIALS", "message": "E-mail hoặc mật khẩu không đúng.", "details": {}}}
```

### Example — fields missing

```http
POST /api/auth/login
Content-Type: application/json

{"email": "not-an-email", "password": ""}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Một số trường cần sửa.", "details": {"email": "Nhập địa chỉ e-mail.", "password": "Nhập mật khẩu."}}}
```

## Errors every other endpoint can answer

These answers are the same for every endpoint that needs a token, so they are
shown once here.

### Example — no token

```http
GET /api/applications
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "UNAUTHENTICATED", "message": "Hãy đăng nhập để tiếp tục.", "details": {}}}
```

### Example — a token the API does not know

```http
GET /api/applications
Authorization: Bearer token-u-nobody
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "UNAUTHENTICATED", "message": "Hãy đăng nhập để tiếp tục.", "details": {}}}
```

### Example — a role that may not call the endpoint

```http
GET /api/applications
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Vai trò của bạn không được làm việc này.", "details": {}}}
```

## Changes

- 2026-11-30 — first version, before any front-end code.
- 2026-11-30 — the human-readable values are now Vietnamese: error `message`s and `details` messages, schedule `reason`s, notification `message`s, and the sample names and texts in the examples (rooms, campaign, departments, positions, statements). Why: prompt 4 in `brief.md`, the team wants the whole app in Vietnamese. Field names, `code` values, status values and paths did not change, so the front end needed no change.
