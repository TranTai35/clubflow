# ClubFlow back end (PA#4)

## 1. Team

| Full name | Student ID | GitHub |
|---|---|---|
| Trần Phước Tài | 24127119 | TranTai35 |
| Nguyễn Đặng Hoàng Khang | 24127410 | ndhkhang2429 |
| Nguyễn Trần Trung Nhân | 24127476 | TrungNhan8386 |

## 2. How to run it

Needed on each machine: Node 20.12 or newer (`process.loadEnvFile`) and PostgreSQL 17 (developed on 17.12;
CI uses the `postgres:17` image) with an empty database named `clubflow`.

**From a clean machine, step by step** (Windows PowerShell; on Linux or macOS use `cp` for `Copy-Item`):

1. Create the database, with your own PostgreSQL user and password:

   ```
   psql -U postgres -c "CREATE DATABASE clubflow;"
   ```

   Without PostgreSQL installed, Docker gives the same thing in one command:

   ```
   docker run -d --name clubflow-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=clubflow -p 5432:5432 postgres:17
   ```

   (then `DATABASE_URL` is `postgresql://postgres:dev@localhost:5432/clubflow`).
2. In `server/`, copy the example settings. Copy the file; do not write `.env` from scratch: it carries
   `APP_TODAY=2026-11-30`, which keeps the seeded campaign open. Without `APP_TODAY` the server uses
   the real date and, after 4 December 2026, answers `409 CAMPAIGN_CLOSED` to every application, so the
   R2, R3 and S5 tests fail.

   ```
   cd server
   Copy-Item .env.example .env
   ```

   Then set only `DATABASE_URL` and `JWT_SECRET` in `.env`. Save it as UTF-8 without a byte-order mark
   (Windows PowerShell 5.1: `Set-Content -Encoding utf8` adds one and the first variable is not read).
3. Install exactly what the lock file says, without running package scripts:

   ```
   npm ci --ignore-scripts
   ```
4. Load the demo data. It can be run again at any time; the result is the same:

   ```
   npm run seed
   ```
5. Start the API on port 3001, or run the tests (`npm test` seeds the database itself, one file at a
   time):

   ```
   npm start
   npm test
   ```
6. Install the front end's packages once, from the repository root. The pre-commit hook and the client
   gates (Prettier, ESLint, build) need them; a `client/node_modules` made before the gates were added
   has no `prettier` or `eslint` ("'prettier' is not recognized"), so run it again after pulling:

   ```
   cd client
   npm ci --ignore-scripts
   cd ..
   ```
7. Once per clone, so `git commit` runs the pre-commit hook (Prettier and ESLint for `client/`):

   ```
   git config core.hooksPath .githooks
   ```

The gates, each from its own folder: in `client/` run `npm run format:check`, `npm run lint` and
`npm run build`; in `server/` run `npm test`. CI runs the same commands (Node 24 for the client, Node 22
and an empty PostgreSQL 17 for the server).

`.env` is ignored by git; never commit it. The only file that is committed is `.env.example`, which holds
placeholders.

| Variable | What it is |
|---|---|
| `PORT` | Port the API listens on. Default 3001, the port the front end's proxy expects. |
| `DATABASE_URL` | PostgreSQL connection string. The only way the server and the seed find the database. |
| `JWT_SECRET` | Secret that signs sign-in tokens. Required: the server stops with a message without it. |
| `UPLOAD_DIR` | Folder for uploaded CVs. Relative paths start from `server/`. Outside `server/src/`. |
| `APP_TODAY` | The date the app treats as today (`YYYY-MM-DD`), so the seeded campaign stays open. Empty means the real date. |
| `CORS_ORIGIN` | The one browser origin allowed to call the API. Empty when the front end uses the Vite proxy. |

`npm run seed` drops and recreates the ClubFlow tables, so it gives the same state on an empty and on
a seeded database. It loads the same data as `mock/data/` (decision in `docs/decisions.md`).

## 3. Demo accounts

| Name in examples | Role | E-mail | Password |
|---|---|---|---|
| exec | Executive | exec@clubflow.test | exec-demo |
| studentA | Applicant | studenta@clubflow.test | studenta-demo |
| studentB | Applicant | studentb@clubflow.test | studentb-demo |
| int-content | Interviewer | int-content@clubflow.test | int-content-demo |
| int-comms | Interviewer | int-comms@clubflow.test | int-comms-demo |

More seeded accounts: `studentc`, `studentd`, `studente` (Applicants, password `<name>-demo`) and
`int-events@clubflow.test` / `int-events-demo` (Interviewer). Student A starts with A01 (Content) and
A02 (Communications). Student B starts with an application of their own (A03, A08), so the next new
application id is A09.

Internal screening note the seed puts on A01: `Strong writing sample. Ask about deadlines in the interview.`

## 4. Data model

PostgreSQL tables in `server/db/schema.sql` (`npm run seed` drops and recreates them). Field names follow
`docs/api/` in snake_case; dates are `DATE`, clock times of the interview day are `TEXT 'HH:MM'`, moments are
`TIMESTAMPTZ`.

| Table | Main fields | Links |
|---|---|---|
| `users` | `id`, `name`, `role` (`executive`, `applicant`, `interviewer`), `email` (unique, lower case), `password_hash` (bcrypt only, no password column) | referenced by `applications`, `interviewer_*`, `schedule_rows`, `assessments`, `notifications` |
| `rooms` | `id`, `name`, `sort_order` (the club's rooms) | referenced by `setup_rooms`, `schedule_rows` |
| `campaigns` | `id`, `name`, `host_club`, `description`, `opens_on`, `closes_on`, `interview_date`, `instructions`, `phase` (`open`, `closed`, `confirmed`), `published_at`, `draft` (JSONB), `draft_saved_at` | one row; parent of `departments`, `slots`, `interview_setup`, `setup_rooms`, `schedules` |
| `departments` | `id`, `campaign_id`, `name`, `sort_order` | `campaign_id` → `campaigns` |
| `positions` | `id`, `department_id`, `title`, `quota`, `description`, `requirements` | `department_id` → `departments`; an application on it blocks its removal |
| `slots` | `id`, `campaign_id`, `start_time`, `end_time` (the hours applicants choose from) | `campaign_id` → `campaigns` |
| `interview_setup` | `campaign_id`, `slot_duration` (15, 20 or 30) | `campaign_id` → `campaigns` |
| `setup_rooms` | `campaign_id`, `room_id`, `sort_order` (the rooms the campaign uses) | → `campaigns`, `rooms` |
| `interviewer_positions` | `interviewer_id`, `position_id` | → `users`, `positions` |
| `interviewer_availability` | `interviewer_id`, `start_time`, `end_time`, `sort_order` | `interviewer_id` → `users` |
| `applications` | `id` (`A01`, …), `applicant_id`, `position_id`, the form fields, `cv_file_name`, `cv_size`, `cv_stored_name`, `note` (internal), `status` (`submitted`, `shortlisted`, `rejected`), `submitted_at`, `result_decision` (`pass`, `fail`), `result_published_at`; `UNIQUE (applicant_id, position_id)` (R3) | → `users`, `positions` |
| `application_availability` | `application_id`, `slot_id` | → `applications`, `slots` |
| `schedules` | `campaign_id`, `status` (`none`, `draft`, `confirmed`), `interview_date`, `window_start`, `window_end`, `duration`, `saved_at`, `confirmed_at`, `has_unsaved_changes` | `campaign_id` → `campaigns` |
| `schedule_rows` | `application_id`, `start_time`, `end_time`, `interviewer_id`, `room_id`, `unassigned_reason`; a row is placed or unassigned (`CHECK`). There is no status column: `proposed` / `conflict` are worked out from the times at every read (`checkRows`) | → `applications`, `users`, `rooms` |
| `assessments` | `application_id`, `interviewer_id`, `score` (1–5), `recommendation` (`pass`, `fail`), `comments` (1–1000), `submitted_at`; one per application (primary key) | → `applications`, `users` |
| `notifications` | `id` (the API shows `n-<id>`), `user_id`, `application_id`, `kind` (`interview`, `result`), `message`, `created_at`, `read` | → `users`, `applications` |

## 5. Rules and checks

One row per rule. The requests are written like the contract examples (an `http` pair, a `curl` line
for an upload). If a check needs a state the seed does not have, its requests create that state first
through the API.

| Rule | Enforced in (file) | Test that proves it | Requests that show it |
|---|---|---|---|
| R1 A campaign publishes only when it is complete | `server/src/campaign-check.js` (`checkCampaign`), `server/src/routes/campaign.js` (`POST /publish`) | `server/test/r1-campaign-publish.test.js`: `R1 a closing date before the opening date and a position with no title or quota return 400 per field and nothing is published`, and 4 more `R1 …` | [R1 checks](#r1-checks) |
| R2 An application is checked before it is stored | `server/src/routes/applications.js` (`checkApplicationForm`, `POST /`), `server/src/uploads.js`, `server/src/campaign-data.js` (`acceptsApplications`) | `server/test/r2-application-checks.test.js`: `R2 a slot that is not one of the club's, or no slot, returns 400 and nothing is stored`, `R2 applying after the campaign is closed returns 409 CAMPAIGN_CLOSED and nothing is stored`, and 5 more `R2 …` | [R2 checks](#r2-checks) |
| R3 One application per position | `server/src/routes/applications.js` (`POST /`, duplicate check under the application lock); `UNIQUE (applicant_id, position_id)` in `server/db/schema.sql` | `server/test/r3-one-application-per-position.test.js`: `R3 second application for the same position returns 409 with the id of the first`, and 3 more `R3 …` | [R3 checks](#r3-checks) |
| R4 A decision changes one application | `server/src/routes/applications.js` (`changeOne`, `PATCH /:id/status`, `PUT /:id/note`) | `server/test/r4-decision-one-application.test.js`: `R4 shortlisting A01 leaves A02 as it was`, `R4 the internal note stays with the application it was written on`, and 5 more `R4 …` | [R4 checks](#r4-checks) |
| R5 The draft schedule follows the brief | `server/src/schedule-rules.js` (`planDraft`, `candidateStarts`), `server/src/routes/schedule.js` (`POST /generate`, `generateErrors`), `server/src/schedule-data.js` (`shortlistedApplications`, `interviewSetup`) | `server/test/r5-draft-schedule.test.js`: `R5 only shortlisted applications are scheduled`, `R5 an application that cannot be placed is Unassigned with its reason, not rejected`, `R5 the same student is never in two overlapping interviews`, and 5 more `R5 …` | [R5 checks](#r5-checks) |
| R6 Every edit is checked again | `server/src/schedule-rules.js` (`checkRows`, `editProblems`, `findFreeTime`), `server/src/routes/schedule.js` (`PUT /rows/:applicationId`, `POST /rows/:applicationId/resolve`), `server/src/schedule-data.js` (`readSchedule` works out every row's status at each read) | `server/test/r6-edits-checked-again.test.js`: `R6 moving A01 and A02 both to 09:00-09:20 makes both Conflict, naming each other`, `R6 giving one interviewer two interviews at once makes both Conflict`, `R6 resolving a conflict moves the row to a time that overlaps nothing`, and 4 more `R6 …` | [R6 checks](#r6-checks) |
| R7 Confirmation has conditions, and then nothing changes | `server/src/routes/schedule.js` (`POST /confirm`, `notReady`; sets `campaigns.phase = 'confirmed'`), `scheduleConfirmed` in `server/src/schedule-data.js`; the lock after confirmation: `campaignLocked` in `server/src/campaign-data.js`, used in `server/src/routes/campaign.js`, `server/src/routes/setup.js` (`PUT /interview-setup`) and `changeOne` in `server/src/routes/applications.js` | `server/test/r7-confirmation.test.js`: `R7 confirmation is refused with 409 naming every conflict and every unassigned application`, `R7 confirmation is refused with 409 while applications are still open`, `R7 after confirmation editing a row is refused with 409`, `R7 after confirmation changing an application is refused with 409`, and 9 more `R7 …` | [R7 checks](#r7-checks) |
| R8 Assessments and results | `server/src/routes/interviews.js` (`POST /:applicationId/assessment`, `findInterview`), `server/src/routes/applications.js` (`PUT /:id/result`, `POST /:id/result/publish`), `server/src/routes/notifications.js`, `server/src/notifications.js` (`notify`) | `server/test/r8-assessments-results.test.js`: `R8 only the assigned interviewer submits an assessment`, `R8 an assessment is submitted once and cannot be replaced`, `R8 publishing a result sends the applicant an in-app notification`, `R8 a result is refused until the schedule is confirmed`, and 7 more `R8 …` | [R8 checks](#r8-checks) |
| S1 No query built from strings | Every `pool.query(sql, [values])` in `server/src/` (`auth.js`, `routes/auth.js`, `routes/applications.js`): values only as `$1`, `$2`; the only SQL built in code is from constants (`selectApplications(DETAIL_COLUMNS…)`) | `server/test/auth.test.js`: *S1: SQL in an id or an e-mail is only data*; *S1: queries never splice a request value into SQL* | [5.1](#51-s1-sql-in-the-input-is-only-data): SQL in the id → `404`, in the e-mail and password → `401` |
| S2 No secret in the code | `server/src/config.js` (stops without `DATABASE_URL` or `JWT_SECRET`, no fallback); `.gitignore` (`.env`, `server/.env`); only `server/.env.example` with placeholders is committed | `server/test/auth.test.js`: *S2: the server stops with the reason when JWT_SECRET is missing*; *S2: no fallback secret in the source, no .env file in git* | [5.2](#52-s2-no-secret-in-the-history-none-needed-to-start): history search for secrets; start the server without `JWT_SECRET` → exit 1 with the reason |
| S3 No open CORS | `server/src/app.js` (`corsForOneOrigin`): no `cors` package, no `*`; only `CORS_ORIGIN` gets `Access-Control-Allow-Origin`, a preflight from any other origin gets `403` | `server/test/auth.test.js`: *S3: only CORS_ORIGIN gets Access-Control-Allow-Origin*; *S3: a preflight from another origin is refused, from CORS_ORIGIN accepted*; *S3: without CORS_ORIGIN no origin gets a CORS header*; *S3: no cors package and no wildcard origin in the source* | [5.3](#53-s3-one-origin-only): preflight from `http://evil.example` → `403`, from `CORS_ORIGIN` → `204` with the header |
| S4 Ownership checks and the hidden internal note | `server/src/auth.js` (`authenticate`: the user and role come from the database; `requireRole`); `server/src/routes/applications.js` (an applicant's list is filtered in SQL `WHERE`, another applicant's application → `403`, `note` only selected for the Executive) | `server/test/auth.test.js`: *S4: an interviewer may not list or open applications*; *S4: the Executive lists all eight; each applicant only their own*; *S4: an applicant cannot open another applicant's application*; *S4: the internal note reaches the Executive and no one else*; *the role comes from the database, not from the token* | [5.4](#54-s4-own-applications-and-the-hidden-note): Student A → A03 `403`; A01 without `note` for Student A, with it for the Executive; an interviewer → `403` |
| S5 Upload checks | `server/src/uploads.js` (Multer limits, `cvProblem`, `storeCv`, `cvPath`), `server/src/routes/applications.js` (`POST /`, `GET /:id/cv`) | `server/test/s5-cv-upload.test.js`: `S5 a PDF of 5 MB plus one byte is refused and nothing is stored`, `S5 an HTML file named cv.pdf sent as application/pdf is refused and nothing is stored`, `S5 a real PDF named ../../index.js is stored under a name the server makes up, inside UPLOAD_DIR`, `S5 a stored CV is served as application/pdf, only to who may open it` | [S5 checks](#s5-checks) |

Each check below starts from a fresh seed (`npm run seed`, then `npm start`) and creates what it needs
through the API. `{{file:<name>:<size>}}` is a generated file of that size; a name ending in `.pdf`
starts with `%PDF-`, any other name is plain text.

### R1 checks

Publishing with a closing date before the opening date, an empty title and a quota of 0 is refused with a
message per field:

```http
POST /api/campaign/publish
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"name": "SAB Recruitment 2026", "hostClub": "Student Activities Board (SAB)", "description": "Join the team that runs SAB's campus campaigns.", "opensOn": "2026-11-23", "closesOn": "2026-11-20", "interviewDate": "2026-12-09", "instructions": "Apply once per position.", "departments": [{"id": "dep-media", "name": "Media & Communications", "positions": [{"id": "pos-content", "title": "Content", "quota": 2, "description": "Write posts and articles.", "requirements": "A writing sample."}, {"id": "pos-comms", "title": "", "quota": 0, "description": "Run SAB's channels.", "requirements": "Clear writing."}]}, {"id": "dep-events", "name": "Events", "positions": [{"id": "pos-events", "title": "Event Operations", "quota": 2, "description": "Plan and run events.", "requirements": "Weekend availability."}]}]}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "The campaign cannot be published yet.", "details": {"closesOn": "The closing date must be after the opening date.", "departments[0].positions[1].title": "Enter the position title.", "departments[0].positions[1].quota": "Enter a quota from 1 to 50."}}}
```

The published campaign did not change (closing date still 4 December), and the body was kept as the draft:

```http
GET /api/campaign
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "name": "SAB Recruitment 2026", "hostClub": "Student Activities Board (SAB)", "description": "…", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "…", "phase": "open", "departments": [{"id": "dep-media", "name": "Media & Communications", "positions": [{"id": "pos-content", "title": "Content", "quota": 2, "description": "…", "requirements": "…"}, …]}, …]}}
```

```http
GET /api/campaign/draft
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "name": "SAB Recruitment 2026", "hostClub": "Student Activities Board (SAB)", "description": "Join the team that runs SAB's campus campaigns.", "opensOn": "2026-11-23", "closesOn": "2026-11-20", "interviewDate": "2026-12-09", "instructions": "Apply once per position.", "departments": [{"id": "dep-media", "name": "Media & Communications", "positions": [{"id": "pos-content", "title": "Content", "quota": 2, "description": "…", "requirements": "…"}, …]}, …], "phase": "open", "publishedAt": "2026-11-22T20:00:00+07:00", "draftSavedAt": "…", "hasUnpublishedChanges": true}}
```

### R2 checks

A slot that is not one of the club's is refused, and nothing is stored:

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentD}}" \
  -F positionId=pos-content \
  -F "fullName=Đỗ Đức Thắng" \
  -F studentId=24120004 \
  -F email=studentd@clubflow.test \
  -F phone=0901000004 \
  -F "faculty=Business Administration" \
  -F "statement=I organise events for my faculty." \
  -F availability=slot-0900 \
  -F availability=slot-2200 \
  -F "cv=@{{file:thang-cv.pdf:40KB}};type=application/pdf"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": {"availability": "Choose times from the club's slots."}}}
```

After the Executive closes applications, a correct application is refused with `409`:

```http
POST /api/campaign/close
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "name": "SAB Recruitment 2026", "hostClub": "Student Activities Board (SAB)", "description": "…", "opensOn": "2026-11-23", "closesOn": "2026-12-04", "interviewDate": "2026-12-09", "instructions": "…", "phase": "closed", "departments": […]}}
```

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentD}}" \
  -F positionId=pos-content \
  -F "fullName=Đỗ Đức Thắng" \
  -F studentId=24120004 \
  -F email=studentd@clubflow.test \
  -F phone=0901000004 \
  -F "faculty=Business Administration" \
  -F "statement=I organise events for my faculty." \
  -F availability=slot-0900 \
  -F "cv=@{{file:thang-cv.pdf:40KB}};type=application/pdf"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "CAMPAIGN_CLOSED", "message": "Applications for this campaign are closed.", "details": {}}}
```

Neither request stored an application (the next id would have been A09):

```http
GET /api/applications/A09
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "NOT_FOUND", "message": "There is no application A09.", "details": {}}}
```

The statement limit (300 words) and the CV checks are shown in `docs/api/03-applications.md` and in
[S5 checks](#s5-checks).

### R3 checks

Student A applying for Content again gets `409` with the id of A01:

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F positionId=pos-content \
  -F "fullName=Student A" \
  -F studentId=24120001 \
  -F email=studenta@clubflow.test \
  -F phone=0901000001 \
  -F "faculty=Information Technology" \
  -F "statement=Applying again by mistake." \
  -F availability=slot-0900 \
  -F "cv=@{{file:student-a-cv.pdf:40KB}};type=application/pdf"
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "DUPLICATE_APPLICATION", "message": "You already applied for this position.", "details": {"applicationId": "A01"}}}
```

Another position of the same campaign is allowed:

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentA}}" \
  -F positionId=pos-events \
  -F "fullName=Student A" \
  -F studentId=24120001 \
  -F email=studenta@clubflow.test \
  -F phone=0901000001 \
  -F "faculty=Information Technology" \
  -F "statement=I can also help at SAB's events on weekends." \
  -F availability=slot-1300 \
  -F "cv=@{{file:student-a-cv.pdf:40KB}};type=application/pdf"
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"application": {"id": "A09", "applicant": {"id": "u-studenta", "name": "Student A", "studentId": "24120001", "email": "studenta@clubflow.test"}, "position": {"id": "pos-events", "title": "Event Operations", "department": "Events"}, "submittedAt": "…", "status": "submitted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Information Technology", "statement": "I can also help at SAB's events on weekends.", "availability": [{"id": "slot-1300", "start": "13:00", "end": "14:00"}], "cv": {"fileName": "student-a-cv.pdf", "size": 40960}}}
```

### R4 checks

Shortlisting A01 changes A01 only:

```http
PATCH /api/applications/A01/status
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"status": "shortlisted"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}, "note": "Strong writing sample. Ask about deadlines in the interview."}}
```

```http
GET /api/applications/A02
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:20:00+07:00", "status": "submitted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}, "note": ""}}
```

A note written on A02 stays on A02; A01 keeps its own:

```http
PUT /api/applications/A02/note
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"note": "Good channel ideas."}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A02", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:20:00+07:00", "status": "submitted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}, "note": "Good channel ideas."}}
```

```http
GET /api/applications/A01
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "shortlisted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}, "note": "Strong writing sample. Ask about deadlines in the interview."}}
```

### R5 checks

State first: the seed leaves A01 and A02 `submitted`, and only shortlisted applications are scheduled. So
shortlist them (A03, A04 and A05 are shortlisted in the seed) and close the campaign:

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

The same request for `A02`, then:

```http
POST /api/campaign/close
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"campaign": {"id": "cmp-2026", "phase": "closed", …}}
```

A window that cannot work is refused with a message per field:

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

The draft has one row for each shortlisted application (A01–A05; A06–A08 were rejected and are not in it),
each with the interviewer of its position, a room, and 20 minutes. A01 and A02 are the same student and both
fit 09:00, so both are `conflict`, naming each other; A05 has no room at a time its interviewer is free, so
it is `unassigned` with the reason, and it is still `shortlisted`:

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
  {"applicationId": "A02", …, "start": "09:00", "end": "09:20", "interviewer": {"id": "u-int-comms", "name": "Võ Thanh Tâm"}, "room": {"id": "room-b", "name": "Room B (Meeting Room)"}, "status": "conflict", "reason": "Student A also has A01 at 09:00–09:20.", "conflictsWith": ["A01"]},
  {"applicationId": "A03", …, "start": "09:20", "end": "09:40", …, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A04", …, "start": "09:20", "end": "09:40", …, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A05", "applicant": {…}, "position": {"id": "pos-events", "title": "Event Operations"}, "start": null, "end": null, "interviewer": null, "room": null, "status": "unassigned", "reason": "No room is free at a time when the applicant and a Event Operations interviewer are both available.", "conflictsWith": []}
], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": true}}
```

```http
GET /api/applications/A05
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A05", …, "status": "shortlisted", …}}
```

### R6 checks

State: the draft of the R5 checks above. Resolving A02 moves it to the first time that overlaps nothing, so
A01 is no longer in conflict:

```http
POST /api/schedule/rows/A02/resolve
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", …, "rows": [
  {"applicationId": "A01", …, "start": "09:00", "end": "09:20", …, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A02", …, "start": "09:40", "end": "10:00", "interviewer": {"id": "u-int-comms", "name": "Võ Thanh Tâm"}, "room": {"id": "room-a", "name": "Room A (Media Lab)"}, "status": "proposed", "reason": null, "conflictsWith": []},
  …
], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": true}}
```

A row that is not in conflict cannot be resolved:

```http
POST /api/schedule/rows/A03/resolve
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "NOT_IN_CONFLICT", "message": "A03 is not in conflict. Use Edit to change it.", "details": {}}}
```

An edit with values that break the rules is refused, one message per field, and the row does not change:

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

An edit that gives the Communications interviewer two interviews at 09:40 is accepted, and the whole draft is
checked again: A02 and A04 both become `conflict`, naming each other:

```http
PUT /api/schedule/rows/A04
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"start": "09:40", "interviewerId": "u-int-comms", "roomId": "room-b"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "draft", …, "rows": [
  {"applicationId": "A01", …, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A02", …, "start": "09:40", "end": "10:00", …, "status": "conflict", "reason": "Võ Thanh Tâm also interviews A04 at 09:40–10:00.", "conflictsWith": ["A04"]},
  {"applicationId": "A03", …, "status": "proposed", "reason": null, "conflictsWith": []},
  {"applicationId": "A04", …, "start": "09:40", "end": "10:00", …, "status": "conflict", "reason": "Võ Thanh Tâm also interviews A02 at 09:40–10:00.", "conflictsWith": ["A02"]},
  {"applicationId": "A05", …, "status": "unassigned", …}
], "savedAt": null, "confirmedAt": null, "hasUnsavedChanges": true}}
```

Giving the same room (or moving A01 and A02 to the same time again) is checked the same way (tests
`R6 giving one room two interviews at once makes both Conflict` and `R6 moving A01 and A02 both to 09:00-09:20 …`).

### R7 checks

State: the draft of the R5 checks (A01 and A02 shortlisted, the campaign closed, `generate`). Confirming
while A01 and A02 are in conflict and A05 is unassigned is refused, naming each one; the schedule stays a draft:

```http
POST /api/schedule/confirm
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "SCHEDULE_NOT_READY", "message": "The schedule cannot be confirmed yet.", "details": {"A01": "Conflict: Student A also has A02 at 09:00–09:20.", "A02": "Conflict: Student A also has A01 at 09:00–09:20.", "A05": "Unassigned: No room is free at a time when the applicant and a Event Operations interviewer are both available."}}}
```

Without a draft the answer is `409 NO_DRAFT`; while applications are still open `details` has `campaign`; an
application still `submitted` is named by its id. Next, fix the draft (`POST /api/schedule/rows/A02/resolve`, then
`PUT /api/schedule/rows/A05` with `{"start": "09:00", "interviewerId": "u-int-events", "roomId": "room-b"}`) and
confirm:

```http
POST /api/schedule/confirm
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"schedule": {"status": "confirmed", "parameters": {…}, "rows": […], "savedAt": "…", "confirmedAt": "…", "hasUnsavedChanges": false}}
```

Confirming again, and every change after confirmation, is refused with `409`. Each of these requests leaves the data as it was:

```http
POST /api/schedule/confirm
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error": {"code": "SCHEDULE_CONFIRMED", "message": "The schedule is confirmed and can no longer change.", "details": {}}}
```

`POST /api/schedule/generate`, `PUT /api/schedule/rows/A01` and `POST /api/schedule/save` give the same
`SCHEDULE_CONFIRMED`. The campaign, the interview setup and the screening decisions give `CAMPAIGN_LOCKED`:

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

`POST /api/campaign/publish` and `PUT /api/interview-setup` give the same `CAMPAIGN_LOCKED`. Student A and the
interviewers are refused the confirmation with `403`.

### R8 checks

State: the confirmed schedule of the R7 checks. Only the assigned interviewer submits an assessment; the
Communications interviewer is refused on A01, the Executive too:

```http
POST /api/interviews/A01/assessment
Authorization: Bearer {{token:int-comms}}
Content-Type: application/json

{"score": 4, "recommendation": "pass", "comments": "Clear answers."}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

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

A second assessment is refused and the first stays:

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

Values outside the limits (`{"score": 7, "recommendation": "maybe", "comments": ""}`) give `400` with a message for
`score`, `recommendation` and `comments`; before the schedule is confirmed there is no interview and the answer
is `404`. The Executive records Pass for A01; Student A does not see it yet:

```http
PUT /api/applications/A01/result
Authorization: Bearer {{token:exec}}
Content-Type: application/json

{"decision": "pass"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", …, "result": {"decision": "pass", "publishedAt": null}, …, "note": "Strong writing sample. Ask about deadlines in the interview."}}
```

```http
GET /api/applications/A01
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", …, "result": null, …}}
```

Publishing shows the result on that application and sends Student A an in-app notification; A02 is not touched.
The notification list is the applicant's own, newest first (`n-1` and `n-2` are the interview notifications
that confirmation created):

```http
POST /api/applications/A01/result/publish
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", …, "result": {"decision": "pass", "publishedAt": "…"}, …}}
```

```http
GET /api/notifications
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"items": [{"id": "n-6", "applicationId": "A01", "kind": "result", "message": "The result of your application for Content (A01) is published: passed.", "createdAt": "…", "read": false}, {"id": "n-2", "applicationId": "A02", "kind": "interview", "message": "Your interview for Communications (A02) is on 2026-12-09 at 09:40–10:00, Room A (Media Lab).", "createdAt": "…", "read": false}, {"id": "n-1", "applicationId": "A01", "kind": "interview", "message": "Your interview for Content (A01) is on 2026-12-09 at 09:00–09:20, Room A (Media Lab).", "createdAt": "…", "read": false}]}
```

Once published the result cannot change:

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

An application rejected at CV screening has no interview: `PUT /api/applications/A06/result` gives
`409 NOT_SCHEDULED`; before the confirmation it is `409 SCHEDULE_NOT_CONFIRMED`; publishing with nothing recorded is
`409 NO_DECISION`.

### S5 checks

A PDF of 5 MB plus one byte (5 242 881 bytes) is refused:

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentD}}" \
  -F positionId=pos-content \
  -F "fullName=Đỗ Đức Thắng" \
  -F studentId=24120004 \
  -F email=studentd@clubflow.test \
  -F phone=0901000004 \
  -F "faculty=Business Administration" \
  -F "statement=I organise events for my faculty." \
  -F availability=slot-0900 \
  -F "cv=@{{file:big-cv.pdf:5242881B}};type=application/pdf"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": {"cv": "The CV must be at most 5 MB."}}}
```

An HTML file (the repository's `index.html`) named `cv.pdf` and sent as `application/pdf` is refused,
because it does not start with `%PDF-`:

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentD}}" \
  -F positionId=pos-content \
  -F "fullName=Đỗ Đức Thắng" \
  -F studentId=24120004 \
  -F email=studentd@clubflow.test \
  -F phone=0901000004 \
  -F "faculty=Business Administration" \
  -F "statement=I organise events for my faculty." \
  -F availability=slot-0900 \
  -F "cv=@index.html;filename=cv.pdf;type=application/pdf"
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error": {"code": "VALIDATION_ERROR", "message": "Some fields need attention.", "details": {"cv": "The CV must be a PDF file."}}}
```

Neither file was stored, and no application was made:

```http
GET /api/applications/A09
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "NOT_FOUND", "message": "There is no application A09.", "details": {}}}
```

A real PDF named `../../index.js` is accepted and stored under a name the server makes up; only the last
part of the name is shown:

```sh
curl -i http://localhost:3001/api/applications \
  -H "Authorization: Bearer {{token:studentD}}" \
  -F positionId=pos-content \
  -F "fullName=Đỗ Đức Thắng" \
  -F studentId=24120004 \
  -F email=studentd@clubflow.test \
  -F phone=0901000004 \
  -F "faculty=Business Administration" \
  -F "statement=I organise events for my faculty." \
  -F availability=slot-0900 \
  -F "cv=@{{file:cv.pdf:4KB}};filename=../../index.js;type=application/pdf"
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"application": {"id": "A09", "applicant": {"id": "u-studentd", "name": "Đỗ Đức Thắng", "studentId": "24120004", "email": "studentd@clubflow.test"}, "position": {"id": "pos-content", "title": "Content", "department": "Media & Communications"}, "submittedAt": "…", "status": "submitted", "interview": null, "result": null, "phone": "0901000004", "faculty": "Business Administration", "statement": "I organise events for my faculty.", "availability": [{"id": "slot-0900", "start": "09:00", "end": "10:00"}], "cv": {"fileName": "index.js", "size": 4096}}}
```

The file is in `UPLOAD_DIR` as `<uuid>.pdf` (for example `server/uploads/3f2b6c1e-….pdf`), next to the
seed's `A01.pdf` … `A08.pdf`; nothing was written at `../../index.js`. It comes back as a PDF:

```http
GET /api/applications/A09/cv
Authorization: Bearer {{token:studentD}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/pdf
X-Content-Type-Options: nosniff
```

All requests below run on a fresh seed (`npm run seed`, then `npm start`); `{{token:<name>}}` is the token
of that demo account from `POST /api/auth/login`, as in `docs/api/`. `npm test` seeds the database itself.

### 5.1 S1: SQL in the input is only data

```http
GET /api/applications/A01'%20OR%20'1'='1
Authorization: Bearer {{token:exec}}
```

```http
HTTP/1.1 404 Not Found
Content-Type: application/json

{"error": {"code": "NOT_FOUND", "message": "There is no application A01' OR '1'='1.", "details": {}}}
```

```http
POST /api/auth/login
Content-Type: application/json

{"email": "x'--@a.b", "password": "' OR '1'='1"}
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error": {"code": "INVALID_CREDENTIALS", "message": "The e-mail or the password is wrong.", "details": {}}}
```

### 5.2 S2: no secret in the history, none needed to start

No `.env` file was ever committed, and the only `JWT_SECRET=` value in any commit is the placeholder of
`server/.env.example` (the CI workflow writes a random one at run time):

```sh
git log --all --format= --name-only | grep -E '(^|/)\.env$'           # prints nothing
git grep -h "JWT_SECRET=" $(git rev-list --all) -- ':!*.md' | sort -u   # placeholder and the CI step only
```

Starting without `JWT_SECRET` (an empty value in the environment wins over `server/.env`):

```sh
JWT_SECRET= npm start          # PowerShell: $env:JWT_SECRET=''; npm start
```

```text
ClubFlow server: the configuration is not usable.
  - JWT_SECRET is not set: sign-in tokens cannot be signed without it.
Set these in the environment or in …\server\.env (see server/.env.example).
```

The process exits with code 1 before it opens the port.

### 5.3 S3: one origin only

With `CORS_ORIGIN=http://localhost:5173`:

```http
OPTIONS /api/applications
Origin: http://evil.example
Access-Control-Request-Method: GET
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

```http
OPTIONS /api/applications
Origin: http://localhost:5173
Access-Control-Request-Method: GET
```

```http
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET, POST, PUT, PATCH, OPTIONS
Access-Control-Allow-Headers: Authorization, Content-Type
```

A plain request from another origin gets its answer without `Access-Control-Allow-Origin`, so the browser
does not hand it to that page. With `CORS_ORIGIN` empty no origin gets the header (the Vite proxy is same-origin).

### 5.4 S4: own applications and the hidden note

```http
GET /api/applications/A03
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

```http
GET /api/applications/A01
Authorization: Bearer {{token:studentA}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"application": {"id": "A01", "applicant": {…}, "position": {…}, "submittedAt": "2026-11-24T09:12:00+07:00", "status": "submitted", "interview": null, "result": null, "phone": "0901000001", "faculty": "Information Technology", "statement": "…", "availability": […], "cv": {…}}}
```

No `note` field. The same request as the Executive ends with
`"note": "Strong writing sample. Ask about deadlines in the interview."`.

```http
GET /api/applications
Authorization: Bearer {{token:int-content}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error": {"code": "FORBIDDEN", "message": "Your role cannot do this.", "details": {}}}
```

`GET /api/applications` as Student A lists A01 and A02 only.

## 6. Uploads

One upload: the CV on the application form (`POST /api/applications`, field `cv`, `multipart/form-data`).

- **Accepts** — one PDF of at most 5 MB (5 242 880 bytes). A PDF is a file whose first bytes are `%PDF-`;
  the file name and the declared type are not trusted. Multer (`server/src/uploads.js`) keeps the file in
  memory and stops reading past 5 MB; a larger file, a file that does not start with `%PDF-` or a missing
  file gets `400 VALIDATION_ERROR` with a message for `cv`.
- **Nothing kept on refusal** — the file is written only after every check of the application has passed
  (R2, R3). If the database then refuses the application, the written file is removed.
- **Where files go** — the folder named by `UPLOAD_DIR` (`uploads`, so `server/uploads/`, outside
  `server/src/`; ignored by git). Each file gets a name the server makes up, `<random UUID>.pdf`; the
  client's file name is stored only as text (its last part, without any path) and shown as
  `cv.fileName`. The seed puts `A01.pdf` … `A08.pdf` there for the seeded applications.
- **Who may open a CV** (`GET /api/applications/:id/cv`) — the Executive; the applicant who owns the
  application; the interviewer assigned to it in the confirmed schedule. No token: `401`; anyone else
  `403`; no such application `404`. The file is sent as `application/pdf` with
  `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`, never as HTML.

## 7. Sign-in

The front end keeps the token and the user in `localStorage` under the key `clubflow.auth`
(`client/src/components/AuthProvider.jsx`). Components read them with `useAuth()` (`client/src/auth.jsx`).

Why: a route opened directly, or reloaded, must still know who is signed in, which memory alone cannot do;
`localStorage` also keeps the session when a link opens in a new tab. Every request sends
`Authorization: Bearer <token>`. A `401` from the API means the token is no longer accepted (for example the server runs with another
`JWT_SECRET`): `useRequest` in `client/src/auth.jsx` signs the user out and goes to `/signin`, remembering the
page to return to. Sign-out removes the stored value.

Trade-off: a script running in the page can read `localStorage`, so the token is exposed if the page ever
has a cross-site scripting hole. We accepted this for the course demo because an `httpOnly` cookie would need
CSRF protection as well, which the contract does not describe.

## 8. Product owner decisions

We did not find posts of the product owners under *ClubFlow — questions for the product owners* that answer
the points below, so we have no link to cite (the same as in `FRONTEND.md`, section 5). These are the team's
own decisions where the brief and the contract leave room. They are in the code and in `docs/api/`, and any of
them can change if a product-owner post says otherwise. The seed decisions are in `docs/decisions.md`.

| Decision | Where |
|---|---|
| Closing applications is the Executive's action (`POST /api/campaign/close`); closing twice answers `200` and changes nothing. The schedule can be generated while applications are open, but it cannot be confirmed until they are closed. | `docs/api/04-campaign.md`, `docs/api/05-schedule.md`, `server/src/routes/schedule.js` (`notReady`) |
| The generator places each application on its own (first free time, interviewer and room, in id order) and then checks the whole draft for overlaps of the same applicant, interviewer or room. Resolve moves a conflicting row to the first time that overlaps nothing. | `docs/api/05-schedule.md`, `server/src/schedule-rules.js` |
| A row's status is not stored: it is worked out from the times at every read, so it can never disagree with them. | `server/src/schedule-data.js` (`readSchedule`) |
| Confirm needs no *Save Changes* first: it stores the draft itself (`savedAt` is set). | `server/src/routes/schedule.js` (`POST /confirm`) |
| Confirm is also refused when a shortlisted application has no row in the draft, or a row belongs to an application that is no longer shortlisted (screening changed after the draft was made); the answer names it and says to generate again. | `server/src/routes/schedule.js` (`notReady`) |
| Confirmation notifies every scheduled applicant of the date, time and room (`kind` `interview`); publishing a result notifies that applicant (`kind` `result`). Only the API creates notifications. | `docs/api/08-notifications.md`, `server/src/routes/schedule.js`, `server/src/routes/applications.js` |
| A result is recorded first and can change until it is published; each application has its own result. An interviewer never sees it; the Executive sees a recorded decision. | `docs/api/07-results.md`, `server/src/routes/interviews.js` |
| After confirmation the campaign, the interview setup, the screening decisions and the schedule are read-only (`CAMPAIGN_LOCKED`, `SCHEDULE_CONFIRMED`); one flag, `campaigns.phase = 'confirmed'`, is the lock. | `docs/api/05-schedule.md`, `server/src/campaign-data.js` |

## 9. Not done

Every endpoint of `docs/api/README.md` (29) is served, and `npm test` passes on CI (the `Server tests` job, runs
#45 and #46 of PR #18). These limits are known and are not tested:

- **The draft does not follow the setup.** Changing the interview setup (`PUT /api/interview-setup`) or the
  screening decision of an application after a draft exists does not change the rows of that draft. The
  Executive generates the draft again; confirmation refuses a draft that no longer matches the shortlist, but
  it does not recheck a room that was removed from the setup, or an interviewer whose availability changed.
- **No sign-out endpoint and no token revocation.** The contract has none; a token stays valid for 12 hours
  (`LIFETIME` in `server/src/auth.js`, tested in `server/test/auth.test.js`) unless the account is deleted.
- **No limit on sign-in attempts.** Not asked for by the brief or the rubric.
- **The front end's use of the real API** is described in `FRONTEND.md`, not here: this document covers the server.
