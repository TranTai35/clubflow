# ClubFlow PA#4 and PA#5 Self-Assessment Report

Team: Trần Phước Tài (24127119), Nguyễn Đặng Hoàng Khang (24127410), Trung Nhân (24127476).
Final commit: the tag `final`. The earlier reports (PA#2, PA#3) are in the history of this file.

Both milestones are handed in with the same repository folder. The PA#4 zip is named
`24127119-24127410-24127476_88.zip` and the PA#5 zip `24127119-24127410-24127476_82.zip`; each number is the total of
its own table below.

## PA#4: Express back end

**Final self-assessed total: 88/100**

| # | Criterion | Points claimed | Evidence and rationale |
|---|---|---:|---|
| 1 | The contract, served | 13/15 | All 29 endpoints of `docs/api/README.md` are served (`BACKEND.md` § 9). `tools/contract-check.mjs` is run one file at a time on a fresh seed (`BACKEND.md` § 2; `AI-LOG.md` PA#4 entry 6 records the one-stream run with 29 FAIL and why each file now gets its own seed). Bad input gets 400 with a message per field and one error shape; `npm test` has 94 passing tests. Held back: we did not send every field of every POST/PUT/PATCH a wrong type by hand. |
| 2 | The rules R1–R8 | 14/15 | One test group per rule, named with its id (`server/test/`), each sending real HTTP requests; R1–R4 `b332814`…`43a68b2`, R5–R8 `9d9bcf3`…`2a10ef1`. The checks of `BACKEND.md` § 5 were run on a fresh seed (`AI-LOG.md` PA#4 entry 8). Held back: § 9 lists that the draft does not follow a later change of the interview setup. |
| 3 | The whole flow on the real API | 8/10 | C1–C11 walked in the built `client/dist/` on the real server with the demo accounts; the data was still there after a server restart; a changed `JWT_SECRET` sent the browser to sign-in (`AI-LOG.md` PA#4 entry 8). Held back: after a confirmed schedule the **Regenerate draft** button is still shown and the 409 gives no message on screen; after switching account the app returns to `/applications/A01` and shows an error. Both are in entry 8 and were not fixed. |
| 4 | Structure, database and seed | 5/5 | `server/src/` split into modules with one `config.js` that reads the environment; `server/db/schema.sql`; `npm run seed` run twice gives the same state (entry 8); only `DATABASE_URL` finds the database. |
| 5 | Sign-in, JWT and roles | 9/10 | Passwords hashed with bcryptjs, same answer for a wrong password and an unknown e-mail, role read from the token, tests for a missing, wrong-secret, `alg: none`, expired and edited token (`server/test/auth.test.js`). The token expires 12 hours after sign-in (`LIFETIME` in `server/src/auth.js`); the test `the token expires within 24 hours of sign-in` was committed red first, then the code (`AI-LOG.md` PA#4 entry 11). Held back: the front end keeps the token until it is refused, and there is no sign-out endpoint, so a token cannot be revoked before it expires. |
| 6 | The five security flaws S1–S5 | 14/15 | S1 queries take request data as `$n` parameters; S2 no fallback secret, the server exits with code 1 without `JWT_SECRET` (`server/src/config.js`, checked by hand in entry 8 after a wrong first attempt); S3 CORS only for the origin in `CORS_ORIGIN` (`server/src/app.js`); S4 ownership checks and the note hidden; S5 `%PDF-` check, size limit, stored name made up, served as `application/pdf`. Secret search over all branches and commits: clean (entry 8). Held back: one point for the gaps we did not probe with our own requests beyond the tests. |
| 7 | Tests | 8/10 | `npm test` passes: 94 tests, 94 pass, 0 fail, 0 skipped, 0 todo (`checks/gates-final.txt`), also in CI (the `Server tests` job). R1–R4, S5 and R5–R8 were written first and committed red (`07be7b4`…`7e183a8`, `8c9da4b`…`a9bdc2c`, messages end in "(red)"). Held back: the tests of S1–S4 (`dd51f92`) came after the code (`754b3bd`, `3d27ded`), and two test commits changed existing tests (`73bc3fa` seeds in `before()`, `8a689f7` checks S2 and S3 by behaviour); both are explained in `AI-LOG.md` PA#4 entries 2–4. |
| 8 | The brief and the rules file | 4/5 | `brief.md` holds the prompts for PA#4; `AGENTS.md` has "Server (PA#4)" and "Server: never" (`c8601bf`). Held back: the detailed working brief was written by the assistant from the rubric, which `brief.md` says plainly. |
| 9 | AI-LOG.md | 9/10 | `## PA#4` has ten entries by all three members, each with tool, request, Changed and Rejected; wrong results are recorded with the check that caught them (entry 5 and 6 for the tests, entry 8 for the wrong S2 check and the unusable first clone). |
| 10 | Commit history | 4/5 | Tests before code for R1–R8 and S5, one commit per rule, messages say what changed, each member under their own name. Held back: the S1–S4 commits mix tests and code across a few commits. |
| | **Total** | **88/100** | |

## PA#5: Harness and AI dossier

**Final self-assessed total: 82/100**

| # | Criterion | Points claimed | Evidence and rationale |
|---|---|---:|---|
| 1 | The rules file and how it changed | 13/15 | `AGENTS.md` (99 lines): stack, commands, conventions and a never list for this product (`HARNESS.md` § 4 lists four commits: `0f8bb45`, `4f8641a`, `c8601bf`, `b18f2b2`). Two lines trace to incidents: the server rules to `AI-LOG.md` PA#4 entry 7, the gate rule to § 5.1 (the `eslint-disable`). Held back: one row of the timeline has a team decision as its reason. |
| 2 | Gates that run and can fail | 20/25 | Formatter check, linter, build and tests each run with one command (`HARNESS.md` § 3), on a fresh clone of `main` at `0d58e7e` with output in `checks/gates-final.txt` (94/94 tests), and in CI (`.github/workflows/ci.yml`, jobs `client` and `server`). `checks/ci-runs.png` shows PA#4 runs (#22 red to #46 green) and the `feat/pa5-gates` runs (#1 red, #3–#6 red, #7 green). Red runs named for Prettier, ESLint and the server tests (§ 2). The one `eslint-disable` was disclosed and removed in `4b16c03`. Held back: no red run is recorded for the build, the contract check (not in CI) or the pre-commit hook, and `checks/gates-final.txt` lacks the exit-code lines (the file says why). |
| 3 | Self-review: what the harness caught | 21/25 | Five incidents in § 5 from PA#3, PA#4 and the final build: the ESLint errors caught by CI (5.1), the sign-in redirect (5.2), the 5-minute mark found in the browser (5.3), the empty-database sign-in tests caught by a CI run (5.4, commit `73bc3fa`), and a gap in CI itself (5.5: the server tests did not run in CI until PR #18, `4f1dd00`). Each names the check, the commit and the rule or why none. Held back: 5.2 and 5.3 were caught by hand in the browser, and 5.5 records a gap nobody is recorded as having seen. |
| 4 | AI-LOG.md for the whole project | 16/20 | One file, entries from PA#2 (21), PA#3 (15) and PA#4 (10) in order, each with tool and request, entries by all three members (Khang's PR #12 and S1–S4 entries, Nhân's R1–R4/S5 entry, the rest by Tài). Its history grows with the work (commits on 9 Nov, 30 Nov, 2–7 Dec). Held back: the PA#3 entries were written at the end of their sessions, and PA#4 entry 2 was corrected in place by `1bf0063` rather than by a new dated line. |
| 5 | Human gates | 9/10 | `HARNESS.md` § 6 lists the steps that cannot be undone with one command (the `filter-branch` rewrite of PR #16 with Khang's agreement, reseeding, confirming a schedule, tagging `final`, secrets) with who ran each and where it is recorded. "Work kept by hand" names the merges into `main`, the role-by-role walk of the main flow (`AI-LOG.md` PA#3 entry 12) and the first real Vite builds (PA#3 entries 7 and 8, `Tool — none`). No secret was ever committed: the only `.env` file ever added is `server/.env.example` (search re-run on 7 December at `ed16626`, `AI-LOG.md` PA#4 entry 8). Held back: the row for tagging `final` and the zip names no person yet, and Khang and Nhân have not confirmed the trailer decision. |
| 6 | Commit history of the harness | 3/5 | Each gate, each rules-file change and each AI-LOG entry is its own commit with a message that says what changed (`b18f2b2`, `4b16c03`, `e569436`, `4f1dd00`). Held back: the CI server job and the lint and format gates arrived in the last week of the project, not at the start. |
| | **Total** | **82/100** | |

## What we did not manage

- The S1–S4 tests were written after the code, not before it.
- The draft schedule does not follow a later change of the interview setup (`BACKEND.md` § 9).
- After a confirmed schedule the **Regenerate draft** button is still shown with no message; after an account switch the app returns to an application the new user may not open.
- The build, the contract check and the pre-commit hook have no recorded red run, and the contract check is not in CI.
- `checks/gates-final.txt` has no exit-code lines because of a batch-file mistake; the output of each command is there.
- Fourteen older commits keep assistant trailers; we did not rewrite history for them.
