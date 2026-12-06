# PA#4 brief — what we gave the assistant

**Tool:** Claude (claude.ai, a session with the course project attached: the ClubFlow brief, the PA#3,
PA#4 and PA#5 rubrics and `contract-check`). Model: Claude Sonnet 5.5 (the model
shown in the session).

The PA#3 brief is in the history of this file (commit `a938672` and earlier). This file replaces it.

Rule of this file: it holds the prompts exactly as they were sent, in order, each with its date and time.
Paste a prompt here only after sending it; never write one afterwards to look better.

## Working brief for the server work (committed 2026-12-06 11:04, `ab48462`)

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

## Prompt 1 — 2026-12-06, between 01:23 and 01:31 (Trần Phước Tài)

Sent in Vietnamese, as written, after the assistant offered to write the test files for R5–R8:

> tui đã chuyển sang main, viết test

The time is worked out from the repository and the chat, not read from the message: PR #19 (`BACKEND.md`) was merged at 01:23, and the assistant's check of the pull requests that came after the tests was written is stamped 01:31. The working brief above did not exist yet: Tài asked for it later that night ("soạn brief") and it was committed at 11:04 (`ab48462`).

What the assistant did: wrote `server/test/schedule-flow.js` and the four test files `r5-draft-schedule.test.js` (8 tests), `r6-edits-checked-again.test.js` (7), `r7-confirmation.test.js` (13) and `r8-assessments-results.test.js` (11) from `docs/api/05–08`, with the rule id first in each test name. It checked only the syntax (`node --check`): its machine has no PostgreSQL. It said not to commit them on a `main` that had no sign-in or helpers yet. Tài ran them on his machine once the helpers were in `main`: all four files failed with `404` on `POST /api/schedule/generate`, and he committed them as red commits `8c9da4b` (R5, 11:32), `63247d5` (R6), `811acf0` (R7) and `a9bdc2c` (R8), all 11:38.

## Prompt 2 — 2026-12-06, between 11:38 and 11:45 (Trần Phước Tài)

Sent after pushing the four red commits (the push of `a9bdc2c` was at 11:38 and the first green commit `9d9bcf3` is at 11:45). The message was the output of `git log --oneline -5`, with no sentence of his own:

```text
git log --oneline -5
a9bdc2c (HEAD -> feat/pa4-rules-r5-r8, origin/feat/pa4-rules-r5-r8) test(server): R8 tests, assessments and results (red)
811acf0 test(server): R7 tests, confirmation has conditions and then nothing changes (red)
63247d5 test(server): R6 tests, every edit is checked again (red)
8c9da4b test(server): R5 tests, the draft schedule follows the brief (red)
ef9ce37 (origin/main, origin/HEAD, main) Merge pull request #21 from TranTai35/feat/pa4-rules-r1-r4-clean
```

The follow-up messages, one for each step: the pasted output of a test run (R7 failing with `404` on `confirm`), "xong r5", "xong r6 rồi", "tiếp theo" (R8), the pasted output of `npm test`, and "tui đã push lên github rồi".

What the assistant did: wrote the code for one rule at a time, after the tests: R5 (`schedule-rules.js`, `schedule-data.js`, `routes/schedule.js`), then R6, R7 (`setup-check.js`, `routes/setup.js`) and R8 (`routes/interviews.js`, the result routes, `notifications.js`), and told Tài to read `git diff --stat -- server/test docs/api mock` before each commit. Tài ran the tests and made the commits `9d9bcf3`, `fb7f94e`, `de12eee` and `2a10ef1` (11:45 to 11:54). The test, contract and mock files were not changed.

## What the team changed after reading the assistant's answers

- 2026-12-06: the assistant told Tài to send all of `docs/api/` to one server with `contract-check`. The run had 29 FAIL lines, all `409` on files 06–08, because each of those files builds its own schedule on a fresh seed. Corrected by running one file at a time on a freshly seeded server (06: 20/20, then 07 and 08 without a failure). Nothing in the code or the contract changed (`AI-LOG.md`, entry 6).
- 2026-12-06: the assistant's screenshots of the Actions page for `checks/ci-runs.png` were returned three times (two run pages, two images with a gap, one too small to read). The accepted image is `778e94f`.
- 2026-12-06: the red commits of R5–R8 were green in CI, because the `main` of that time had no job for the server tests. The job came with PR #18 (`352c9b8`); the red run of that job is #22, the green runs #45 and #46.
- 2026-12-06: the assistant switched Tài's working copy to an old `main` while reading a file, and `BACKEND.md` showed as modified. Tài restored it and pulled.
- 2026-12-06: an automatic reminder asked the assistant to end commits and pull requests with its own name. Tài's rule is that only he is the author, so the assistant did not add the line, and no commit of this work has one.

The same cases are in `AI-LOG.md` under `## PA#4`.
