# PA#4 brief — what we gave the assistant

**Tool:** Claude (claude.ai, a session with the course project attached: the ClubFlow brief, the PA#3,
PA#4 and PA#5 rubrics and `contract-check`). Model: TODO (the model shown in the session when the prompt
was sent).

The PA#3 brief is in the history of this file (commit `a938672` and earlier). This file replaces it.

Rule of this file: it holds the prompts exactly as they were sent, in order, each with its date and time.
Paste a prompt here only after sending it; never write one afterwards to look better.

## Working brief for the server work (Prompt 1 below is this text)

**Stack and files.**
- Server: Node.js with Express in `server/`, PostgreSQL 17, one `pg` pool in `server/src/db.js`.
- Libraries allowed: `express`, `pg`, `jsonwebtoken`, `bcryptjs`, `multer`. Add nothing else and never a
  package with an install script (`npm ci --ignore-scripts` must install everything).
- Settings: only the variables of `server/.env.example` (`PORT`, `DATABASE_URL`, `JWT_SECRET`,
  `UPLOAD_DIR`, `APP_TODAY`, `CORS_ORIGIN`), read in one module, `server/src/config.js`.
- Tests: `node:test` in `server/test/`, real HTTP requests to the app, run with `npm test`.

**The contract is the specification.** Serve exactly `docs/api/` (README table and the eight files). A
field, status code or error shape the contract does not have is not added.

**Rules the server enforces on every request, not only in the front end.**
- R1 a campaign publishes only when complete; R2 an application is checked before it is stored;
  R3 one application per position; R4 a decision changes one application.
- R5 the draft schedule follows the brief; R6 every edit is checked again; R7 confirmation has
  conditions and then nothing changes; R8 assessments and results.
- Each refusal answers in the contract's error shape with the reason a person can read.

**Five security flaws, as constraints.**
- S1 no query built from strings: every query takes request data as parameters, and a sort or filter
  field is checked against a list.
- S2 no secret in the code, no fallback such as `process.env.JWT_SECRET || '…'`; the server stops with a
  message when `JWT_SECRET` is missing.
- S3 no `cors()` without options; only `CORS_ORIGIN`.
- S4 an applicant sees only their own applications, an interviewer only the interviews assigned to them,
  and the internal note never leaves the Executive's answers.
- S5 an upload is a PDF (first bytes `%PDF-`) of at most 5 MB, stored under `UPLOAD_DIR` (outside
  `server/src/`) with a name the server chooses, and opened only by who may.

**The order of work, for every rule.**
1. The test first, with the rule's id first in its name (`R7 confirmation is refused with 409 while a
   conflict remains`). Run it, see it fail for the right reason, commit it ("(red)").
2. Then the code that makes it pass, committed after the test.
3. Never change a test, the contract (`docs/api/`) or the seed (`mock/data/`, `server/scripts/seed.js`)
   to make something pass. If a test or the contract looks wrong, stop and say so; the team decides, and a
   change is written in the file's `## Changes` and in `AI-LOG.md` before the code.
4. After every request, read `git diff -- server/test docs/api mock` and report any line the team did not
   ask for.
5. No `.skip`, `.only` or `todo` in a test.

**How done is checked.** In `server/`: `npm ci --ignore-scripts`, a fresh `npm run seed` (twice, on an
empty and on a seeded database), `npm test`, and the requests of the table in `BACKEND.md` section 5. A
commit never contains `.env`, a connection string with a password or a key.

## Prompt 1 — TODO date and time (Trần Phước Tài)

TODO: paste the text of the working brief above exactly as it is sent, followed by the request for the
first rule, for example: "Make the R5 tests pass, one rule at a time, starting with
`server/test/r5-draft-schedule.test.js`. The tests are committed and red; do not change them."

What the assistant did: TODO (fill in after the answer: files changed, commits, anything it rejected).

## Prompt 2 — TODO date and time (Trần Phước Tài)

TODO: the next prompt as sent (R6, R7, R8, the checks, a correction).

## What the team changed after reading the assistant's answers

TODO: one line per case where an answer was rejected or corrected (for example a test the assistant
wanted to weaken), with the commit. This is also an entry in `AI-LOG.md` under `## PA#4`.
