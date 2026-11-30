# ClubFlow project rules (PA#3 — React front end on a written API contract)

Read this file, `brief.md` and `docs/api/README.md` before writing code.

## Stack

- Front end: React with Vite in `client/`, React Router (`BrowserRouter`), plain CSS in
  `client/src/styles.css` (bundled by Vite). No form library, no CSS framework, no other
  JavaScript framework (no Next.js, no Remix framework mode).
- API: the contract in `docs/api/` is the source of truth. In PA#3 it is served by the mock
  `mock/server.mjs` (Node built-in modules only, data in `mock/data/`); in PA#4 an Express server
  replaces it on the same port (3001) without changing the front end.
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
4. `npm run build` in `client/`; the built `client/dist/` is what is marked.
