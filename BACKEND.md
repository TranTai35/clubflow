# ClubFlow back end (PA#4)

Draft skeleton. Every `TODO` must be filled in or removed before the hand-in.

## 1. Team

| Full name | Student ID | GitHub |
|---|---|---|
| Trần Phước Tài | 24127119 | TranTai35 |
| Nguyễn Đặng Hoàng Khang | 24127410 | ndhkhang2429 |
| Nguyễn Trần Trung Nhân | 24127476 | TrungNhan8386 |

## 2. How to run it

Database: PostgreSQL 17 (developed on 17.12; CI uses the `postgres:17` image). Node 20.12 or newer
(`process.loadEnvFile`).

In `server/`:

```
npm ci --ignore-scripts
cp .env.example .env        # then fill DATABASE_URL and JWT_SECRET
npm run seed
npm start
npm test
```

On Windows PowerShell use `Copy-Item .env.example .env`. Create an empty database first
(`CREATE DATABASE clubflow;`).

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
| R1 A campaign publishes only when it is complete | TODO | TODO | TODO |
| R2 An application is checked before it is stored | TODO | TODO | TODO |
| R3 One application per position | TODO | TODO | TODO |
| R4 A decision changes one application | TODO | TODO | TODO |
| R5 The draft schedule follows the brief | TODO | TODO | TODO |
| R6 Every edit is checked again | TODO | TODO | TODO |
| R7 Confirmation has conditions, and then nothing changes | TODO | TODO | TODO |
| R8 Assessments and results | TODO | TODO | TODO |
| S1 No query built from strings | Every `pool.query(sql, [values])` in `server/src/` (`auth.js`, `routes/auth.js`, `routes/applications.js`): values only as `$1`, `$2`; the only SQL built in code is from constants (`selectApplications(DETAIL_COLUMNS…)`) | `server/test/auth.test.js`: *S1: SQL in an id or an e-mail is only data*; *S1: queries never splice a request value into SQL* | [5.1](#51-s1-sql-in-the-input-is-only-data): SQL in the id → `404`, in the e-mail and password → `401` |
| S2 No secret in the code | `server/src/config.js` (stops without `DATABASE_URL` or `JWT_SECRET`, no fallback); `.gitignore` (`.env`, `server/.env`); only `server/.env.example` with placeholders is committed | `server/test/auth.test.js`: *S2: the server stops with the reason when JWT_SECRET is missing*; *S2: no fallback secret in the source, no .env file in git* | [5.2](#52-s2-no-secret-in-the-history-none-needed-to-start): history search for secrets; start the server without `JWT_SECRET` → exit 1 with the reason |
| S3 No open CORS | `server/src/app.js` (`corsForOneOrigin`): no `cors` package, no `*`; only `CORS_ORIGIN` gets `Access-Control-Allow-Origin`, a preflight from any other origin gets `403` | `server/test/auth.test.js`: *S3: only CORS_ORIGIN gets Access-Control-Allow-Origin*; *S3: a preflight from another origin is refused, from CORS_ORIGIN accepted*; *S3: without CORS_ORIGIN no origin gets a CORS header*; *S3: no cors package and no wildcard origin in the source* | [5.3](#53-s3-one-origin-only): preflight from `http://evil.example` → `403`, from `CORS_ORIGIN` → `204` with the header |
| S4 Ownership checks and the hidden internal note | `server/src/auth.js` (`authenticate`: the user and role come from the database; `requireRole`); `server/src/routes/applications.js` (an applicant's list is filtered in SQL `WHERE`, another applicant's application → `403`, `note` only selected for the Executive) | `server/test/auth.test.js`: *S4: an interviewer may not list or open applications*; *S4: the Executive lists all eight; each applicant only their own*; *S4: an applicant cannot open another applicant's application*; *S4: the internal note reaches the Executive and no one else*; *the role comes from the database, not from the token* | [5.4](#54-s4-own-applications-and-the-hidden-note): Student A → A03 `403`; A01 without `note` for Student A, with it for the Executive; an interviewer → `403` |
| S5 Upload checks | TODO | TODO | TODO |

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

TODO: what each upload accepts (PDF only, first bytes `%PDF-`, at most 5 MB), where files go
(`UPLOAD_DIR`, outside `server/src/`), the name the server stores them under, and who may open a CV
(the applicant who owns it, the Executive, the interviewer assigned to that application).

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
