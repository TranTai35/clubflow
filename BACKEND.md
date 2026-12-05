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
| S1 No query built from strings | TODO | TODO | TODO |
| S2 No secret in the code | `server/src/config.js` | TODO | TODO: history search for secrets; start the server without `JWT_SECRET` |
| S3 No open CORS | TODO | TODO | TODO |
| S4 Ownership checks and the hidden internal note | TODO | TODO | TODO |
| S5 Upload checks | TODO | TODO | TODO |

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
