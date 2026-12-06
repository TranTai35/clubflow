# ClubFlow back end (PA#4)

Draft skeleton. Every `TODO` must be filled in or removed before the hand-in.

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
6. Once per clone, so `git commit` runs the pre-commit hook (Prettier and ESLint for `client/`):

   ```
   git config core.hooksPath .githooks
   ```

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

PostgreSQL tables in `server/db/schema.sql`:

TODO: one line per table with its main fields and links. Tables: `users`, `rooms`, `campaigns`,
`departments`, `positions`, `slots`, `interview_setup`, `setup_rooms`, `interviewer_positions`,
`interviewer_availability`, `applications`, `application_availability`, `schedules`, `schedule_rows`,
`assessments`, `notifications`.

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
| R5 The draft schedule follows the brief | TODO | TODO | TODO |
| R6 Every edit is checked again | TODO | TODO | TODO |
| R7 Confirmation has conditions, and then nothing changes | TODO | TODO | TODO |
| R8 Assessments and results | TODO | TODO | TODO |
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

TODO: a link to each product-owner post the team relies on, and what it decided. Team decisions are in
`docs/decisions.md`.

## 9. Not done

TODO: any endpoint, rule or check that does not work. Write "nothing" only if that is true.
