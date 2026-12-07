# ClubFlow harness dossier (PA#5)

Every hash, run number and date below was read from the repository (`git log`, `git show`) or from the
GitHub Actions page of `TranTai35/clubflow`. Where the history has nothing to point at, the text says
`TODO:` and names what is missing. Actions page: <https://github.com/TranTai35/clubflow/actions>

## 1. Team

| Member | Student ID | GitHub | Parts of ClubFlow |
| --- | --- | --- | --- |
| Tran Phuoc Tai | 24127119 | TranTai35 | PA#2 static prototype; PA#3 API contract (`docs/api/`), mock, React screens C1–C11; PA#4 R5–R8 (schedule, setup, interviews, notifications, results), `BACKEND.md`; rules file `AGENTS.md`; `AI-LOG.md` |
| Nguyen Dang Hoang Khang | 24127410 | ndhkhang2429 | PA#4 server foundation (skeleton, config, schema, seed, issue #6, PR #12); JWT sign-in, roles and S1–S4 (issue #13, PR #16) |
| Trung Nhan | 24127476 | TrungNhan8386 | PA#5 gates (Prettier, ESLint, pre-commit hook, CI client job, PR #10); PA#4 R1–R4 and S5 test-first (issue #14); CI server job (PR #18) |

## 2. The gates

| Gate | What it checks | Tool | Command | Runs | Added in | Went red |
| --- | --- | --- | --- | --- | --- | --- |
| Formatter check | `client/` is formatted | Prettier 3 | `npm run format:check` (in `client/`) | pre-commit hook, CI job `client` | config `c7a07c6`, CI step `51ef822`, hook `7835b71` | CI run #1 on `51ef822` (Prettier step failed: `client/` not yet formatted); green run #2 on `ba47b91` |
| Linter | no unused code, hooks rules, fast-refresh rule | ESLint 10 (flat config: `@eslint/js` recommended, `react-hooks`, `react-refresh`) | `npm run lint` (in `client/`) | pre-commit hook, CI job `client` | `b613d36` | CI run #3 on `b613d36` (11 errors); runs #4, #5, #6 still red; green run #7 on `e569436` |
| Build | `client/` builds | Vite | `npm run build` (in `client/`) | CI job `client` | step in `51ef822` | No red run recorded: the build step has not failed in the runs read |
| Server tests | every rule R1–R8 and S1–S5, real HTTP requests on an empty PostgreSQL | `node:test` | `npm test` (in `server/`) | CI job `server`; locally | script `dd51f92` (Khang), CI job `4f1dd00` (Nhân) | CI runs #20 and #22 on `4f1dd00` (Test step failed); green runs #45 and #46 on `a7dadf2`. Red tests before code: `8c9da4b` (R5), then the R6–R8 red commits (see `BACKEND.md` section 5) |
| Contract check | each file of `docs/api/` against a running server | `tools/contract-check.mjs` (course tool, `1c9e546`) | `node tools/contract-check.mjs --base http://localhost:3001 --only <file>.md` | locally, on a fresh seed, one file at a time; not in CI | `1c9e546` | Locally, while the server was incomplete: the CV download, apply and status examples of `03-applications.md` failed (`AI-LOG.md` PA#4 entry 2); 19/19 after R2–R4 and S5 (entry 5). The one-stream run with 29 FAIL (entry 6) was a wrong invocation, not a server defect |
| Pre-commit hook | runs the two client gates before a commit that touches `client/` | `.githooks/pre-commit` (plain sh) | `git config core.hooksPath .githooks` once per clone | on commit | `7835b71` | No failure recorded |

No gate has `continue-on-error`, `.skip`, `.only` or `todo` (`git grep -nE '\.(skip|only)\(|todo' -- server/test` prints nothing), and `client/eslint.config.js` turns no rule off.
The one `eslint-disable-line react-hooks/exhaustive-deps` that existed in `client/src/pages/executive/ApplicationReview.jsx` (the debounced search effect) was written with the PA#3 screen in `6d4cfa3`, before the ESLint gate existed, and was not added to make a gate pass. It was removed in `4b16c03` (2026-12-07): the search box now calls `useDebouncedCallback` from its change handler. CI runs #71 and #72 on `166e278` are green, and `git grep -n 'eslint-disable' -- client/src` prints nothing.
The red runs of the client gates were left red on purpose until their fix commits (the messages of `51ef822` and `b613d36` say so).

## 3. How to run them

From a fresh clone (Node 24 for the client, Node 22 for the server, PostgreSQL 17):

```
git clone https://github.com/TranTai35/clubflow.git
cd clubflow
git checkout final
```

Client (from `client/`):

```
cd client
npm ci --ignore-scripts
npm run format:check
npm run lint
npm run build
```

Server (from `server/`):

```
cd server
npm ci --ignore-scripts
cp .env.example .env
```

Edit `server/.env`: set `DATABASE_URL` to an empty database you own and `JWT_SECRET` to a long random string; the other variables keep the values of `.env.example`. Then:

```
npm test
```

The tests seed the database themselves (`test/helpers.js`), so `npm run seed` is not needed first.

Contract check (optional, not in CI): `npm run seed`, `npm start`, then in another terminal from the repository root `node tools/contract-check.mjs --base http://localhost:3001 --only 01-auth.md`; reseed and restart before each of the eight files.

Pre-commit hook: `git config core.hooksPath .githooks`.

The output of all of these, run on a fresh clone of `main` at `769395e` (PR #40, the last change to `server/`) with an empty database, is in `checks/gates-final.txt`. The file says at its top how to check that the tag `final` changes nothing in `client/` or `server/` after that run.

## 4. Rules file timeline

The rules file is `AGENTS.md`. Four commits changed it.

| Date | Commit | Change | Why |
| --- | --- | --- | --- |
| 2026-11-09 | `0f8bb45` | Created: seven lines for the PA#2 static prototype (plain HTML and CSS, mobile first, landmarks, labels, no dependencies) | Team decision at the start of PA#2 |
| 2026-11-30 | `4f8641a` | Rewritten for React: stack, the contract as the source of truth, a never list (no edits to `docs/api/` or `mock/`, no endpoint outside the contract, relative `/api` only, no data in components, three data states, no new dependency), screens rules, checks before a commit | PA#3 start; written from the PA#3 rubric (`AI-LOG.md` PA#3 entry 4) |
| 2026-12-06 | `c8601bf` | Added "Server (PA#4)" (stack, order of checks 401/403/404/409/400, tests, red-then-green order), "Server: never" (never change a test, `docs/api` or the seed to make something pass; no string-built SQL; no fallback secret; no bare `cors()`; ownership rules; PDF `%PDF-` and 5 MB; no `.skip`/`.only`/`todo`; never commit `.env`) and check 5 (`npm test`, then contract-check one file at a time) | `AI-LOG.md` PA#4 entries 2 and 5 (the `JWT_SECRET` fallback and CORS findings, tests run one file at a time, tests not weakened), the incident in section 5.4, PA#4 rubric |
| 2026-12-07 | `b18f2b2` | Added to "Never": a gate is never made to pass by weakening it (no `eslint-disable`, no rule turned off, no Prettier ignore, no `continue-on-error`); an exception needs its reason in `HARNESS.md` and the commit message first. Check 4 now lists `npm run format:check`, `npm run lint` and `npm run build` | The ESLint incidents of section 5.1 and the removal of the last `eslint-disable` (`4b16c03`, `AI-LOG.md` entry 9) |

The rules file was created on 2026-11-09 for PA#2, rewritten on 2026-11-30 for PA#3, and extended on 2026-12-06 (the server) and 2026-12-07 (the gates). The last two rows trace to `AI-LOG.md` PA#4 entries 2 and 5, section 5.4, and section 5.1 with entry 9.

## 5. Self-review

### 5.1 ESLint found three bugs in assistant-written React code (PA#3 code, gate added in PA#5)

- Produced: the PA#3 screens, written with the assistant, had `AuthProvider` and `RequireRole` exported from the same file as hooks (`react-refresh/only-export-components`), a ref written during render in `useRequest` (`react-hooks/refs`), `setState` at the start of data effects, an unused import and a dead assignment.
- Caught by: the ESLint gate in CI. Run #3 on `b613d36` reported 11 errors; runs #4, #5 and #6 stayed red as the errors were fixed one group at a time; run #7 on `e569436` is green.
- Fix commits: `5677ff9` (unused import, dead assignment), `23e89f7` (components moved out of `auth.jsx`), `c5a4599` (refs updated in a layout effect), `e569436` (no `setState` at the start of data effects). The rules were fixed, not disabled.
- Rule afterwards: none in `AGENTS.md`; the gate is the rule (CI job `client` and the pre-commit hook run `npm run lint`). See the note in section 4.

### 5.2 Signing in as another role landed on the previous user's page (PA#3)

- Produced: a front end that, after sign-in, returned to the page remembered from the previous user (`/applications/A09`) and showed "Not available for your role".
- Caught by: a browser walk of C1–C11 with the real React Router; the assistant's stand-in router had hidden it (`AI-LOG.md` PA#3 entry 5, correction 6).
- Fix commit: `dc58818` (after sign-in, return only to a page of the signed-in role).
- Rule afterwards: none; it is a screen bug covered by the walk in `FRONTEND.md`, not a repeatable assistant habit.
- Still open: the fix checks the role, not the user. Signing out as studentA and in as studentE returns to `/applications/A01`, which studentE may not open; the server refuses it and the screen shows an error (`AI-LOG.md` PA#4 entry 8).

### 5.3 The interview-setup screen did not check the 5-minute mark (PA#3)

- Produced: the screen sent 16:01 to the API; the API answered 400 and the screen showed a message that was true only of other values, so it misled. The assistant's first answer was also wrong (it said the message was transient).
- Caught by: Tài in the browser, by pressing Save setup (a person, not a gate); then checked against the contract (`02-setup.md`) and the mock.
- Fix commit: `1474d80` (the time check also requires a multiple of 5 minutes). `AI-LOG.md` PA#3 entry 13.
- Rule afterwards: the contract is the source of truth and a screen checks what it states, already in `4f8641a`'s "Never" list; no new line.

### 5.4 Sign-in tests that only passed on a seeded database (PA#4)

- Produced: `server/test/auth.test.js` (issue #13) was run only after `npm run seed`; on the empty database the PA#4 rubric uses, its five sign-in tests failed.
- Caught by: the CI server job on an empty PostgreSQL. Nhân ran it on a temporary rehearsal branch (run #21, `b801a8d`, red: 49 tests, 38 pass, 5 fail, 6 cancelled, every failure in `auth.test.js`) and reported it in a comment on PR #17 (2026-12-04). Tài repeated the finding as a review comment on PR #16 (2026-12-05) and Khang fixed it. `AI-LOG.md` PA#4 entries 3 and 5 record it.
- Fix commit: `73bc3fa` (the test seeds the database in `before()`; no assertion changed). `npm test` also runs one file at a time since parallel files reseed one database.
- Rule afterwards: `c8601bf` — "`npm test` runs one file at a time and each file reseeds the database", and the CI server job runs on an empty database with no `npm run seed` first (`4f1dd00`).

### 5.5 Gap, not an assistant error: the server tests were not in CI until 2026-12-04

- What the history shows: issue #8 (opened by Tài, 2026-12-01) lists "run the server tests in CI" as an open item for after the server foundation. Nhân added the `server` job in PR #18 (`4f1dd00`, 2026-12-04). Until then the "(red)" test commits were not run by CI. Runs #20 and #22 on `4f1dd00` are red because the `test` script was not on the branch (`Missing script: "test"`, written in PR #18); #45 and #46 on `a7dadf2` are green.
- Who closed the gap is recorded: Nhân wrote the `server` job and PR #18 (`4f1dd00`, "Refs #8"). Who first noticed that the "(red)" test commits were not showing red in CI is not recorded in any pull request, issue or comment, so this is kept as a gap and not counted as one of the incidents above.
- Rule afterwards: `c8601bf` check 5 (the server tests run in CI on every push).

## 6. Human gates

| Step that cannot be undone with one command | Who ran it | Where it is recorded |
| --- | --- | --- |
| Pushing to GitHub and merging every pull request into `main` | Merges: Tran Phuoc Tai (every pull request merged so far). Pushes: by team members, or by the assistant at a member's request | merge commits `Merge pull request #N` authored by Tran Phuoc Tai; `AI-LOG.md` PA#4 entries 3 and 6 |
| Rewriting five shared commits of PR #16 (`git filter-branch`, `--force-with-lease`) | The assistant, only after Khang agreed in the chat | `AI-LOG.md` PA#4 entry 3 |
| Reseeding the database (`npm run seed` wipes and reloads every table) | The person running the server, on their own machine | `AGENTS.md` check 5; the graders do the same before each contract file |
| Confirming a schedule (campaign becomes read-only) | Not run by hand outside tests and the contract-check; the server refuses later changes with 409 | `docs/api/05-schedule.md`, tests R7 |
| Putting a student's CV or personal data in a prompt or the seed | Never done: seed names and CVs are fictional | `AGENTS.md` never list; `.env.example` has no values |
| Tagging `final` and building the zip | Tran Phuoc Tai, 7 December 2026: `git tag final` on `main` after the last pull request, then the two zips of the repository folder with `.git` | git tag, `SELF_ASSESSMENT_REPORT.md` |

Work kept by hand:

- Merging into `main`: Tài merged every pull request, so that a person decides what enters the shared branch (merge commits).
- The role-by-role walk of the main flow: Tài did it in his own browser; the assistant gave the steps and checked what he reported (`AI-LOG.md` PA#3 entry 12). A walk like this is where a person caught the 5-minute bug of section 5.3.
- The first real Vite builds: Tài ran them on his machine, because the assistant could not install packages in its sandbox (`AI-LOG.md` PA#3 entries 7 and 8, `Tool — none`).

Secrets: no `.env` was ever committed. A search of every commit (`git log --all -p -G'JWT_SECRET=...'`) finds only the placeholder in `server/.env.example`, a random secret generated at run time in `.github/workflows/ci.yml`, and a local-only example password in `BACKEND.md` (documentation and tests also name the variable, with no real value). Searched again on 7 December 2026 over every branch, at commit `ed16626`: the only `.env` file ever added is `server/.env.example`.

Left as is: 14 older commits on `main` carry assistant `Co-Authored-By`/`Claude-Session` trailers (eight of Khang's PR #12, six of Tài's PA#3 work, 30 November to 2 December). Tài decided on 7 December 2026 not to rewrite history for them, because the PA#5 rubric does not ask for it and rewriting five shared commits once (`AI-LOG.md` PA#4 entry 3) needed everyone's agreement. No commit made after those carries such a trailer. Khang confirmed this decision on 7 December 2026 (in the chat with the assistant). TODO: Nhân confirms.

## 7. What we would change

Set up the server test job in CI on the first day, before the first red test. The client gates were added with their CI job and showed red, then green, the same evening (runs #1 to #7, 1 December). The server job came later: it was written on 4 December (`4f1dd00`) and reached `main` on 6 December (`352c9b8`, PR #18). Until then CI did not run the server tests, and the proof that the "(red)" tests failed is the local output recorded in `AI-LOG.md`.

We would also run `npm test` on an empty database before opening a pull request, which would have caught section 5.4 before review.
