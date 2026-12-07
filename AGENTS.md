# ClubFlow project rules (PA#3 React front end, PA#4 Express server)

Read this file, `brief.md` and `docs/api/README.md` before writing code. The rules for the front end are in
*Stack*, *Never* and *Screens*; the rules for the server are in *Server* and *Server: never* below.

## Stack

- Front end: React with Vite in `client/`, React Router (`BrowserRouter`), plain CSS in
  `client/src/styles.css` (bundled by Vite). No form library, no CSS framework, no other
  JavaScript framework (no Next.js, no Remix framework mode).
- API: the contract in `docs/api/` is the source of truth. The mock `mock/server.mjs` (Node built-in
  modules only, data in `mock/data/`) served it in PA#3; the Express server in `server/` serves it now,
  on the same port (3001), without changing the front end.
- The front end calls relative paths only (`/api/...`). `client/vite.config.js` forwards `/api`
  to `http://localhost:3001` in both `server.proxy` and `preview.proxy`.
- Signed-in user and token: one React context (`client/src/auth.jsx`), read with `useAuth()`.
  Every request after sign-in sends `Authorization: Bearer <token>`.

## Never

- Never edit `docs/api/` or `mock/` while working on screens. When a screen needs an endpoint or a
  field that the contract does not have, stop and say so; the team changes the contract first,
  with a dated line in that file's `## Changes`, then the mock, then the screen.
- Never call an endpoint that is not in the table of `docs/api/README.md`.
- Never write main-flow data into a component (campaigns, positions, applications, interviewers,
  slots, rooms, the schedule, counts). Counts are computed from the lists the API returns.
- Never use an absolute API URL (`http://localhost:3001/...`).
- Never add a dependency without asking the team first.
- Never ship a data screen without its three states: loading, an error with a Retry button that
  reloads without reloading the page, and an empty state.
- Never hide horizontal overflow to mask a layout problem; wide tables scroll inside their own
  wrapper.
- Never write "verified", template footers ("©", Privacy Policy, Terms…) or sample people who are
  both an applicant and an interviewer.
- Never make a gate pass by weakening it: no `eslint-disable` comment, no rule turned off in
  `client/eslint.config.js`, no file added to `client/.prettierignore`, no `continue-on-error` in
  `.github/workflows/ci.yml`. Fix the code. If a gate really must give way, the reason goes into
  `HARNESS.md` and into the commit message of that change first.

## Server (PA#4)

- Node.js with Express in `server/`, PostgreSQL 17, one `pg` pool in `server/src/db.js`. Libraries:
  `express`, `pg`, `jsonwebtoken`, `bcryptjs`, `multer`, nothing else, and never a package with an
  install script (`npm ci --ignore-scripts` must install everything).
- Settings come only from the variables of `server/.env.example`, read in `server/src/config.js`.
- Routes live in `server/src/routes/`; the rules of the brief (R1-R8) and their data access are in
  separate modules (`schedule-rules.js`, `schedule-data.js`, `campaign-data.js`, `setup-check.js`), so a
  route stays short. Every refusal uses the contract's error shape.
- Order of the checks on every request: token (401), role (403), the thing exists (404), the state
  allows it (409), the values are valid (400).
- Tests: `node:test` in `server/test/`, real HTTP requests, `npm test` (it runs one file at a time and
  each file reseeds the database). A test name starts with its rule id (`R7 ...`).
- Work one rule at a time: the test first, run it and see it fail for the right reason, commit it
  as "(red)", then the code that makes it pass, committed after the test.

## Server: never

- Never change a test, `docs/api/` or the seed (`mock/data/`, `server/scripts/seed.js`) to make something
  pass. When one of them looks wrong, stop and say so; the team decides, and a change is written in that
  file's `## Changes` and in `AI-LOG.md` before the code.
- Never build a query from strings: every value from a request goes in as a parameter, and a sort or
  filter field is checked against a list.
- Never put a secret in the code, and never `process.env.JWT_SECRET || '...'`: the server stops with a
  message when `JWT_SECRET` is missing.
- Never call `cors()` without options; only `CORS_ORIGIN` is allowed.
- Never let an applicant see another applicant's application, an interviewer an interview that is not
  theirs, or anyone but the Executive the internal note.
- Never accept an upload that is not a PDF (first bytes `%PDF-`) or is over 5 MB; store it under
  `UPLOAD_DIR` (outside `server/src/`) with a name the server chooses.
- Never store a field the contract does not have, and never add a status code, field or error shape to an
  answer that the contract does not show.
- Never use `.skip`, `.only` or `todo` in a test.
- Never commit `.env`, a connection string with a password, or a key.

## Screens

- Landmarks (`header`, `nav`, `main`), a skip link, exactly one `<h1>` per screen and no skipped
  heading level. Each screen sets its own `document.title`.
- Moving between screens is a router link (`<a href>`); actions are `<button>`s. No click handlers
  on `div`s.
- Every input has a visible `<label>`. Field errors appear next to their field after the first
  submit, tied to it with `aria-describedby`; errors from a `400` answer go on the matching
  fields. Values stay after an error; submit buttons are disabled while a request is out.
- Mobile first. Check every route at 360, 768 and 1280 px: no horizontal scroll, buttons and
  stand-alone links at least 44 px tall at 360 px.

## Checks before a commit

1. `node mock/server.mjs` freshly started, then `node tools/contract-check.mjs` — every example
   passes.
2. `git diff -- docs/api mock` — no change the team did not ask for.
3. In the browser, with the mock in `normal`, `slow`, `error` and `empty` modes: each data screen
   shows loading, error + Retry, and empty states; routes open directly and after a reload.
4. In `client/`: `npm run format:check`, `npm run lint` and `npm run build`; the built `client/dist/` is
   what is marked. The pre-commit hook and CI run the first two (`git config core.hooksPath .githooks`).
5. For the server, in `server/`: `npm run seed`, then `npm test`; then with a fresh seed and the server
   running, `node tools/contract-check.mjs --only <file>` for each file of `docs/api/` (each file runs on
   its own, on a fresh seed). `git diff -- server/test docs/api mock` shows no change the team did not ask
   for.
