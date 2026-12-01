# PA#4 decisions

Decisions the team made before building the server. Newest at the bottom. Each entry has a date and who decided.

## 2026-12-01 — Seed data (Tài, agreed with Khang)

1. `npm run seed` loads the same data as `mock/data/`: the users in `users.json`, applications A01–A08 in `applications.json`, `campaign.json`, `rooms.json` and `setup.json`. This keeps the examples in `docs/api/` true, and it satisfies the rubric (studentA has A01 and A02, studentB has applications of their own, and there is an interviewer for Content and one for Communications).
2. Demo accounts, e-mails and passwords are the ones in the *Demo accounts* table of `FRONTEND.md` (`exec`, `studentA` … `studentE`, `int-content`, `int-comms`). Passwords are stored hashed (bcryptjs), never as text.
3. The id of the next new application stays **A09** (studentB already owns A03 and A08 in the seed, so no id moves).
4. Running the seed twice gives the same state.

## 2026-12-01 — Internal screening note on A01 (Tài)

The seed puts this internal note on application A01:

> Strong writing sample. Ask about deadlines in the interview.

- It is the same text as in the example of `docs/api/03-applications.md` (the `PUT /api/applications/:id/note` example).
- It must appear in no answer to an applicant or an interviewer (rubric S4; brief, Building 6). Only the Executive sees it.
- `BACKEND.md` repeats this text (section 3, Demo accounts), as the rubric asks.
- The `GET /api/applications/A01` examples that show `"note": ""` for the Executive change to this text, with a line in `## Changes` of `docs/api/03-applications.md`.
