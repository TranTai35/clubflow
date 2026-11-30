# Campaign

Steps C1 (the public campaign) and C3 (create, save as draft, preview, publish).
The semester version serves one club and one active campaign at a time
(brief, scope), so there is one campaign resource, `/api/campaign`, with no id in
the path.

The campaign has a **published** version, which visitors and applicants read,
and a **draft**, which only the Executive edits. *Save as Draft* stores the draft
without checking that it is complete; *Publish Campaign* checks the draft and,
when it is valid, makes it the published version. *Preview Campaign* is done by
the front end: it shows the form's values with the same layout as the public
page, so it needs no endpoint.

`phase` tells where the campaign is:

| `phase` | Meaning |
| --- | --- |
| `open` | published, accepting applications |
| `closed` | the Executive closed applications; the schedule can now be confirmed |
| `confirmed` | the schedule is confirmed; the campaign, the applications and the schedule are read-only |

## The campaign object

| Field | Type | Limits (checked on save and publish) | Required to publish |
| --- | --- | --- | --- |
| `name` | string | at most 120 characters | yes |
| `hostClub` | string | at most 120 characters | yes |
| `description` | string | at most 2000 characters | yes |
| `opensOn` | string `YYYY-MM-DD` or `""` | a real date | yes |
| `closesOn` | string `YYYY-MM-DD` or `""` | a real date | yes, after `opensOn` |
| `interviewDate` | string `YYYY-MM-DD` or `""` | a real date | yes, after `closesOn` |
| `instructions` | string | at most 2000 characters | yes |
| `departments` | list | at most 10 | at least 1 |
| `departments[i].id` | string or `null` | `null` for a new department; the API gives it an id | |
| `departments[i].name` | string | at most 80 characters | yes |
| `departments[i].positions` | list | at most 10 | at least 1 |
| `departments[i].positions[j].id` | string or `null` | `null` for a new position | |
| `departments[i].positions[j].title` | string | at most 80 characters | yes |
| `departments[i].positions[j].quota` | number or `null` | a whole number 1–50 | yes |
| `departments[i].positions[j].description` | string | at most 1000 characters | yes |
| `departments[i].positions[j].requirements` | string | at most 1000 characters | yes |

The public answer adds `id` and `phase`. The Executive's draft answer adds `id`,
`phase`, `publishedAt`, `draftSavedAt` (`null` when the draft equals the
published version) and `hasUnpublishedChanges`.

## GET /api/campaign

The published campaign, for everyone.

- **Who may call it:** public (no token needed).
- **Success:** `200` with `campaign`.
- **Errors:** none in this mock (there is always a published campaign).

### Example — the published campaign

```http
GET /api/campaign
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "…", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "…", "phase": "open", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": 2, "description": "…", "requirements": "…"}, …]}, …]}}
```

## GET /api/campaign/slots

The club's time slots on the interview date, from which an applicant chooses
their availability (brief, scope 2).

- **Who may call it:** public.
- **Success:** `200` with `items`: `id`, `start`, `end`.

### Example — the slots

```http
GET /api/campaign/slots
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"id": "slot-0900", "start": "09:00", "end": "10:00"}, {"id": "slot-1000", "start": "10:00", "end": "11:00"}, {"id": "slot-1300", "start": "13:00", "end": "14:00"}, {"id": "slot-1400", "start": "14:00", "end": "15:00"}]}
```

## GET /api/campaign/draft

The Executive's editable version.

- **Who may call it:** executive.
- **Success:** `200` with `campaign`.
- **Errors:** `401`, `403`.

### Example — the draft

```http
GET /api/campaign/draft
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "…", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "…", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": 2, "description": "…", "requirements": "…"}, …]}, …], "phase": "open", "publishedAt": "2026-11-22T20:00:00+07:00", "draftSavedAt": null, "hasUnpublishedChanges": false}}
```

### Example — an applicant cannot read the draft

```http
GET /api/campaign/draft
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Vai trò của bạn không được làm việc này.", "details": {}}}
```

## PUT /api/campaign/draft

*Save as Draft.* Replaces the draft; the published version does not change.
Missing values are allowed (empty strings, `null` quota, no positions); only the
types and the limits in the table are checked.

- **Who may call it:** executive.
- **Body (JSON):** every field of the campaign object except `id`, `phase` and
  the moments.
- **Success:** `200` with `campaign`, the draft.
- **Errors:** `400` (a wrong type or a limit); `401`; `403`;
  `409 CAMPAIGN_LOCKED` once the schedule is confirmed.

### Example — save an unfinished draft

```http
PUT /api/campaign/draft
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "Tham gia đội ngũ tổ chức các chiến dịch của SAB.", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": 2, "description": "Viết bài đăng và bài báo.", "requirements": "A writing sample."}, {"id": "pos-comms", "title": "Truyền thông", "quota": 2, "description": "Quản lý các kênh của SAB.", "requirements": "Viết rõ ràng."}]}, {"id": "dep-events", "name": "Ban Sự kiện", "positions": [{"id": "pos-events", "title": "Tổ chức sự kiện", "quota": 2, "description": "Lên kế hoạch và tổ chức sự kiện.", "requirements": "Weekend availability."}, {"id": null, "title": "", "quota": null, "description": "", "requirements": ""}]}]}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "Tham gia đội ngũ tổ chức các chiến dịch của SAB.", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": 2, "description": "Viết bài đăng và bài báo.", "requirements": "A writing sample."}, …]}, …], "phase": "open", "publishedAt": "2026-11-22T20:00:00+07:00", "draftSavedAt": "…", "hasUnpublishedChanges": true}}
```

### Example — a wrong type

```http
PUT /api/campaign/draft
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "", "opensOn": "30/11/2026", "closesOn": "", "interviewDate": "", "instructions": "", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": "two", "description": "", "requirements": ""}]}]}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Một số trường cần sửa.", "details": {"opensOn": "Nhập ngày dạng YYYY-MM-DD.", "departments[0].positions[0].quota": "Nhập chỉ tiêu từ 1 đến 50."}}}
```

## POST /api/campaign/publish

*Publish Campaign.* Saves the body as the draft, checks it, and publishes it.
When a check fails nothing is published, the draft keeps the body, and the
answer names every field to fix.

- **Who may call it:** executive.
- **Body (JSON):** as `PUT /api/campaign/draft`.
- **Success:** `200` with `campaign`, the draft (now equal to the published
  version: `hasUnpublishedChanges` is `false`).
- **Errors:** `400` — every missing field, and impossible dates (closing on or
  before opening, interviews on or before closing); `409 POSITION_IN_USE` when
  the body removes a position that already has applications (`details` names
  it); `409 CAMPAIGN_LOCKED` once the schedule is confirmed; `401`; `403`.

### Example — impossible dates and an empty position

```http
POST /api/campaign/publish
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "Tham gia đội ngũ tổ chức các chiến dịch của SAB.", "opensOn": "2026-11-23", "closesOn": "2026-11-20", "interviewDate": "2026-12-09", "instructions": "Mỗi vị trí một hồ sơ.", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": 2, "description": "Viết bài đăng và bài báo.", "requirements": "A writing sample."}, {"id": "pos-comms", "title": "", "quota": 0, "description": "Quản lý các kênh của SAB.", "requirements": "Viết rõ ràng."}]}, {"id": "dep-events", "name": "Ban Sự kiện", "positions": [{"id": "pos-events", "title": "Tổ chức sự kiện", "quota": 2, "description": "Lên kế hoạch và tổ chức sự kiện.", "requirements": "Weekend availability."}]}]}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Chưa thể công bố chiến dịch.", "details": {"closesOn": "Hạn nộp phải sau ngày mở nhận hồ sơ.", "departments[0].positions[1].title": "Nhập tên vị trí.", "departments[0].positions[1].quota": "Nhập chỉ tiêu từ 1 đến 50."}}}
```

### Example — a position with applications cannot be removed

```http
POST /api/campaign/publish
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "Tham gia đội ngũ tổ chức các chiến dịch của SAB.", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "Mỗi vị trí một hồ sơ.", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": 2, "description": "Viết bài đăng và bài báo.", "requirements": "A writing sample."}, {"id": "pos-comms", "title": "Truyền thông", "quota": 2, "description": "Quản lý các kênh của SAB.", "requirements": "Viết rõ ràng."}]}]}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "POSITION_IN_USE", "message": "Không thể xoá vị trí đã có hồ sơ.", "details": {"pos-events": "Tổ chức sự kiện đã có 3 hồ sơ."}}}
```

### Example — publish

```http
POST /api/campaign/publish
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "Tham gia đội ngũ tổ chức các chiến dịch của SAB: viết bài, quản lý kênh và sự kiện.", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "Mỗi vị trí một hồ sơ. Đính kèm CV dạng PDF (tối đa 5 MB) và viết thư động lực tối đa 300 từ.", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": 2, "description": "Viết bài đăng và bài báo cho các chiến dịch của SAB.", "requirements": "Có bài viết mẫu; tiếng Việt và tiếng Anh tốt."}, {"id": "pos-comms", "title": "Truyền thông", "quota": 2, "description": "Quản lý các kênh của SAB và trả lời sinh viên.", "requirements": "Viết rõ ràng; theo được lịch đăng bài."}]}, {"id": "dep-events", "name": "Ban Sự kiện", "positions": [{"id": "pos-events", "title": "Tổ chức sự kiện", "quota": 2, "description": "Lên kế hoạch và tổ chức sự kiện của SAB trong trường.", "requirements": "Rảnh cuối tuần; làm việc nhóm tốt."}]}]}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "Tham gia đội ngũ tổ chức các chiến dịch của SAB: viết bài, quản lý kênh và sự kiện.", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "…", "departments": [{"id": "dep-media", "name": "Ban Truyền thông", "positions": [{"id": "pos-content", "title": "Nội dung", "quota": 2, "description": "…", "requirements": "…"}, …]}, …], "phase": "open", "publishedAt": "…", "draftSavedAt": null, "hasUnpublishedChanges": false}}
```

## POST /api/campaign/close

Closes applications. After this, `POST /api/applications` answers
`409 CAMPAIGN_CLOSED`, and the schedule can be confirmed (brief, scope 5).

- **Who may call it:** executive.
- **Body:** none.
- **Success:** `200` with `campaign`, the public version, `phase` `closed`.
- **Errors:** `409 ALREADY_CLOSED` when the phase is already `closed` or
  `confirmed`; `401`; `403`.

### Example — close applications

```http
POST /api/campaign/close
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "name": "Tuyển thành viên SAB 2026", "hostClub": "Ban Hoạt động Sinh viên (SAB)", "description": "…", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "…", "phase": "closed", "departments": […]}}
```

### Example — closing twice

```http
POST /api/campaign/close
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "ALREADY_CLOSED", "message": "Chiến dịch đã đóng nhận hồ sơ từ trước.", "details": {}}}
```

### Example — applying after the campaign is closed

This is `POST /api/applications` ([03-applications.md](03-applications.md)),
shown here because it needs a closed campaign. The front end keeps everything the
applicant entered.

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentB}}" \
  -F positionId=pos-comms \
  -F "fullName=Lê Thu Hà" \
  -F studentId=24120002 \
  -F email=studentb@clubflow.test \
  -F phone=0901000002 \
  -F "faculty=Công nghệ Thông tin" \
  -F "statement=Mình muốn quản lý các kênh của SAB." \
  -F availability=slot-1000 \
  -F "cv=@{{file:thu-ha-cv.pdf:90KB}};type=application/pdf"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "CAMPAIGN_CLOSED", "message": "Chiến dịch đã đóng nhận hồ sơ.", "details": {}}}
```

## Changes

- 2026-11-30 — first version, before any front-end code.
- 2026-11-30 — the human-readable values are now Vietnamese: error `message`s and `details` messages, schedule `reason`s, notification `message`s, and the sample names and texts in the examples (rooms, campaign, departments, positions, statements). Why: prompt 4 in `brief.md`, the team wants the whole app in Vietnamese. Field names, `code` values, status values and paths did not change, so the front end needed no change.
