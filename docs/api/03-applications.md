# Applications

Steps C5 (apply), C6 (my applications) and C7 (application review). One
application is one student applying for one position: Student A applying for
Nội dung (Content) and for Truyền thông (Communications) makes two applications, A01 and A02, and a
decision on one never changes the other (brief, section 3.4).

## The application object

Lists answer the **summary**; one application answers the **detail**, which is
the summary plus more fields.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | `A01`, `A02`, … |
| `applicant` | object | `id` (the account), `name`, `studentId`, `email` — as entered on the form |
| `position` | object | `id`, `title`, `department` |
| `submittedAt` | string | ISO 8601 moment |
| `status` | string | `submitted`, `shortlisted` or `rejected` (CV screening) |
| `interview` | object or `null` | `date`, `start`, `end`, `room` — only once the schedule is confirmed |
| `result` | object or `null` | `decision` (`pass` or `fail`), `publishedAt` (`null` until published). An applicant sees it only once published; the Executive also sees a recorded, unpublished decision |
| *detail only* `phone`, `faculty`, `statement` | strings | from the form |
| *detail only* `availability` | list | the club's slots the applicant chose: `id`, `start`, `end` |
| *detail only* `cv` | object | `fileName`, `size` (bytes) — the file itself is `GET …/cv` |
| *detail only, executive only* `note` | string | the internal screening note; never sent to an applicant or an interviewer (brief, scope 6) |

## GET /api/applications

- **Who may call it:** executive (every application of the campaign), applicant
  (their own only).
- **Parameters:** none. The list is small (one club, one campaign), so the
  review screen searches, filters, sorts, paginates, counts and exports the list
  it received, without another request.
- **Success:** `200` with `items`, summaries ordered by `id`.
- **Errors:** `401`; `403` for an interviewer (they use `/api/interviews`).

### Example — the Executive's list

```http
GET /api/applications
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"id": "A01", "applicant": {"id": "u-studenta", "name": "Student A", "studentId": "24120001", "email": "studenta@clubflow.test"}, "position": {"id": "pos-content", "title": "Nội dung", "department": "Ban Truyền thông"}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "submitted", "interview": null, "result": null}, …]}
```

### Example — Student A sees A01 and A02 only

```http
GET /api/applications
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"id": "A01", "applicant": {"id": "u-studenta", "name": "Student A", "studentId": "24120001", "email": "studenta@clubflow.test"}, "position": {"id": "pos-content", "title": "Nội dung", "department": "Ban Truyền thông"}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "submitted", "interview": null, "result": null}, {"id": "A02", "applicant": {"id": "u-studenta", "name": "Student A", "studentId": "24120001", "email": "studenta@clubflow.test"}, "position": {"id": "pos-comms", "title": "Truyền thông", "department": "Ban Truyền thông"}, "submittedAt": "2026-11-24T09:20:00+07:00", "status": "submitted", "interview": null, "result": null}]}
```

## GET /api/applications/:id

- **Who may call it:** executive; the applicant who owns it.
- **Path:** `id` — `A01`, …
- **Success:** `200` with `application`, the detail.
- **Errors:** `401`; `403` for another applicant's application or an
  interviewer; `404` when there is no such application.

### Example — Student A opens A01 (no internal note)

```http
GET /api/applications/A01
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {"id": "u-studenta", "name": "Student A", "studentId": "24120001", "email": "studenta@clubflow.test"}, "position": {"id": "pos-content", "title": "Nội dung", "department": "Ban Truyền thông"}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "submitted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Công nghệ Thông tin", "statement": "…", "availability": [{"id": "slot-0900", "start": "09:00", "end": "10:00"}], "cv": {"fileName": "student-a-cv.pdf", "size": 182340}}}
```

### Example — the Executive opens A01 (with the internal note)

```http
GET /api/applications/A01
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {"id": "u-studenta", "name": "Student A", "studentId": "24120001", "email": "studenta@clubflow.test"}, "position": {"id": "pos-content", "title": "Nội dung", "department": "Ban Truyền thông"}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "submitted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Công nghệ Thông tin", "statement": "…", "availability": [{"id": "slot-0900", "start": "09:00", "end": "10:00"}], "cv": {"fileName": "student-a-cv.pdf", "size": 182340}, "note": ""}}
```

### Example — Student A cannot open someone else's application

```http
GET /api/applications/A03
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Vai trò của bạn không được làm việc này.", "details": {}}}
```

### Example — no such application

```http
GET /api/applications/A99
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "NOT_FOUND", "message": "Không có hồ sơ A99.", "details": {}}}
```

## GET /api/applications/:id/cv

The CV file.

- **Who may call it:** executive; the applicant who owns it; the interviewer
  assigned to it in the **confirmed** schedule (brief, scope 6).
- **Success:** `200`, `Content-Type: application/pdf`, the file.
- **Errors (JSON):** `401`; `403` for anyone else; `404`.

### Example — Student A downloads their CV

```http
GET /api/applications/A01/cv
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/pdf
```

### Example — an interviewer before the schedule is confirmed

```http
GET /api/applications/A01/cv
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Vai trò của bạn không được làm việc này.", "details": {}}}
```

## POST /api/applications

Applies for one position with the fixed form (brief, scope 2).

- **Who may call it:** applicant.
- **Body (`multipart/form-data`):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `positionId` | text | yes | a position of the published campaign |
| `fullName` | text | yes | 2–100 characters |
| `studentId` | text | yes | 8 digits |
| `email` | text | yes | an e-mail address |
| `phone` | text | yes | 10 digits starting with 0 |
| `faculty` | text | yes | 2–100 characters |
| `statement` | text | yes | 1–300 words (words are separated by spaces) |
| `availability` | text, repeated | yes | one or more slot ids from `GET /api/campaign/slots`; send the field once per slot |
| `cv` | file | yes | a PDF (the file starts with `%PDF`), at most 5 MB (5 242 880 bytes) |

- **Success:** `201` with `application`, the detail as the applicant sees it,
  `status` `submitted`.
- **Errors, in this order:**
  - `401`, `403` (not an applicant);
  - `409 CAMPAIGN_CLOSED` — applications are closed; nothing is saved. The answer
    is shown in [04-campaign.md](04-campaign.md), after the campaign is closed;
  - `400 VALIDATION_ERROR` — one message per field;
  - `409 DUPLICATE_APPLICATION` — this applicant already applied for this
    position; `details.applicationId` is the existing application, which the
    front end opens. Applying for another position is allowed.

### Example — Vũ Mai Linh applies for Truyền thông (Communications)

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentE}}" \
  -F positionId=pos-comms \
  -F "fullName=Vũ Mai Linh" \
  -F studentId=24120005 \
  -F email=studente@clubflow.test \
  -F phone=0901000005 \
  -F "faculty=Báo chí và Truyền thông" \
  -F "statement=Mình từng phụ trách bản tin của trường cấp ba và muốn tiếp tục viết cho sinh viên." \
  -F availability=slot-0900 \
  -F availability=slot-1000 \
  -F "cv=@{{file:mai-linh-cv.pdf:120KB}};type=application/pdf"
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"application": {"id": "A09", "applicant": {"id": "u-studente", "name": "Vũ Mai Linh", "studentId": "24120005", "email": "studente@clubflow.test"}, "position": {"id": "pos-comms", "title": "Truyền thông", "department": "Ban Truyền thông"}, "submittedAt": "…", "status": "submitted", "interview": null, "result": null, "phone": "0901000005", "faculty": "Báo chí và Truyền thông", "statement": "Mình từng phụ trách bản tin của trường cấp ba và muốn tiếp tục viết cho sinh viên.", "availability": [{"id": "slot-0900", "start": "09:00", "end": "10:00"}, {"id": "slot-1000", "start": "10:00", "end": "11:00"}], "cv": {"fileName": "mai-linh-cv.pdf", "size": 122880}}}
```

### Example — the same position again opens the existing application

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentE}}" \
  -F positionId=pos-comms \
  -F "fullName=Vũ Mai Linh" \
  -F studentId=24120005 \
  -F email=studente@clubflow.test \
  -F phone=0901000005 \
  -F "faculty=Báo chí và Truyền thông" \
  -F "statement=Nộp lại do nhầm." \
  -F availability=slot-0900 \
  -F "cv=@{{file:mai-linh-cv.pdf:120KB}};type=application/pdf"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "DUPLICATE_APPLICATION", "message": "Bạn đã ứng tuyển vị trí này rồi.", "details": {"applicationId": "A09"}}}
```

### Example — fields missing and a CV that is too large

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentD}}" \
  -F positionId=pos-content \
  -F fullName= \
  -F studentId=2412 \
  -F email=studentd@clubflow.test \
  -F phone=0901000004 \
  -F "faculty=Quản trị Kinh doanh" \
  -F "statement=Mình hay tổ chức sự kiện cho khoa." \
  -F "cv=@{{file:big-cv.pdf:6MB}};type=application/pdf"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Một số trường cần sửa.", "details": {"fullName": "Nhập họ và tên.", "studentId": "Nhập MSSV gồm 8 chữ số.", "availability": "Chọn ít nhất một khung giờ bạn có thể tham gia.", "cv": "CV tối đa 5 MB."}}}
```

### Example — a CV that is not a PDF and a statement over 300 words

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentD}}" \
  -F positionId=pos-content \
  -F "fullName=Đỗ Đức Thắng" \
  -F studentId=24120004 \
  -F email=studentd@clubflow.test \
  -F phone=0901000004 \
  -F "faculty=Quản trị Kinh doanh" \
  -F "statement=word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word \
word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word \
word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word \
word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word \
word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word \
word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word \
word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word word" \
  -F availability=slot-0900 \
  -F "cv=@{{file:cv.docx:40KB}};type=application/vnd.openxmlformats-officedocument.wordprocessingml.document"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Một số trường cần sửa.", "details": {"statement": "Thư động lực tối đa 300 từ (hiện có 301 từ).", "cv": "CV phải là tệp PDF."}}}
```

## PATCH /api/applications/:id/status

CV screening: Shortlist Candidate or Reject (C7). Changes only this application.

- **Who may call it:** executive.
- **Body (JSON):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `status` | string | yes | `shortlisted` or `rejected` |

- **Success:** `200` with `application`, the Executive's detail.
- **Errors:** `400`; `401`; `403`; `404`; `409 CAMPAIGN_LOCKED` once the schedule
  is confirmed (applications are read-only, brief scope 5).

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

{"application": {"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Công nghệ Thông tin", "statement": "…", "availability": […], "cv": {…}, "note": ""}}
```

### Example — shortlist A02 (A01 is not touched)

```http
PATCH /api/applications/A02/status
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"status": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:20:00+07:00", "status": "shortlisted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Công nghệ Thông tin", "statement": "…", "availability": […], "cv": {…}, "note": ""}}
```

### Example — reject A09

```http
PATCH /api/applications/A09/status
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"status": "rejected"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A09", "applicant": {…}, "position": {…}, "submittedAt": "…", "status": "rejected", "interview": null, "result": null, "phone": "0901000005", "faculty": "Báo chí và Truyền thông", "statement": "…", "availability": […], "cv": {…}, "note": ""}}
```

### Example — a status that does not exist

```http
PATCH /api/applications/A01/status
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"status": "accepted"}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Một số trường cần sửa.", "details": {"status": "Chọn shortlisted hoặc rejected."}}}
```

### Example — an applicant cannot screen

```http
PATCH /api/applications/A01/status
Authorization: Bearer {{token:studentA}}
Content-Type: application/json

{"status": "shortlisted"}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Vai trò của bạn không được làm việc này.", "details": {}}}
```

## PUT /api/applications/:id/note

The internal screening note (C7). Only the Executive ever sees it.

- **Who may call it:** executive.
- **Body (JSON):**

| Field | Type | Required | Limits |
| --- | --- | --- | --- |
| `note` | string | yes | 0–1000 characters (empty clears the note) |

- **Success:** `200` with `application`, the Executive's detail.
- **Errors:** `400`; `401`; `403`; `404`; `409 CAMPAIGN_LOCKED` once the schedule
  is confirmed.

### Example — add a note to A01

```http
PUT /api/applications/A01/note
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"note": "Bài viết mẫu tốt. Hỏi thêm về deadline khi phỏng vấn."}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Công nghệ Thông tin", "statement": "…", "availability": […], "cv": {…}, "note": "Bài viết mẫu tốt. Hỏi thêm về deadline khi phỏng vấn."}}
```

### Example — a note that is not text

```http
PUT /api/applications/A01/note
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"note": 42}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Một số trường cần sửa.", "details": {"note": "Ghi chú tối đa 1000 ký tự."}}}
```

## Changes

- 2026-11-30 — first version, before any front-end code.
- 2026-11-30 — the human-readable values are now Vietnamese: error `message`s and `details` messages, schedule `reason`s, notification `message`s, and the sample names and texts in the examples (rooms, campaign, departments, positions, statements). Why: prompt 4 in `brief.md`, the team wants the whole app in Vietnamese. Field names, `code` values, status values and paths did not change, so the front end needed no change.
