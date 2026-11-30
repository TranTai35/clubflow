# ClubFlow PA#3 Self-Assessment Report

**Final self-assessed total — 84/100**

The PA#2 report is in the history of this file. Evidence below points at files, routes, contract examples and
commits on branch `feat/pa3-react`.

| # | Criterion | Points claimed | Evidence and rationale |
|---|---|---:|---|
| 1 | The whole main flow, in React | 23/25 | C1–C11 walked through the app's own links and buttons on a fresh mock, with the brief's data: A01 and A02 stay separate (shortlisted separately, scheduled 09:00 and 09:40, Pass and Fail published separately). The walk is written out in `FRONTEND.md` § 4. Each role sees only its own screens (`client/src/App.jsx`, `RequireRole` in `client/src/auth.jsx`). Fix-these list: one timeline from the API (opens 23 Nov, closes 4 Dec, interviews 9 Dec 2026), a title per screen, counts computed from the API's lists, a real applicant overlap for the Conflict, no applicant who is also an interviewer, no "verified", no footer. Points held back: the walk was run by the assistant on a test build; the marked build is `client/dist/`. |
| 2 | Routing, sign-in and shared state | 9/10 | `BrowserRouter`; every route in `FRONTEND.md` § 4 opens directly and after a reload; `*` → *Page not found*; signed out → `/signin` → back (`RequireRole`, `SignIn.jsx`); another role → *Not available for your role*; user and token in one context read with `useAuth()`, cleared on sign-out; every request sends `Authorization: Bearer` (`useRequest`); screens update from the API's answer (`setData`); review filters live in the URL so closing the drawer keeps them (`ApplicationReview.jsx`). |
| 3 | Data from the API: loading, errors, empty lists | 9/10 | `useResource` + `Loadable` on every data screen. `MOCK_MODE=empty`: empty messages and counts 0 on every list screen; `error`: the problem and **Retry**, which reloads without a page reload once the mock is back in `normal`; `slow`: loading shown. The mock log shows one request per thing a screen loads; search filters the loaded list (debounced, no request). See AI-LOG § PA#3 entry 5. |
| 4 | Forms | 9/10 | Visible labels; checks that mirror the contract (`client/src/lib/validate.js`); one message per field after the first try, tied with `aria-describedby`, including fields in the rows of positions (`CampaignEditor.jsx`) and availability ranges (`InterviewSetup.jsx`); `400` details land on the matching fields (e.g. *Phạm Quốc Bảo is available 09:00–10:00 only.* on the slot edit); values kept after errors; submit disabled while a request is out; the application form refuses a non-PDF, a CV over 5 MB and a statement over 300 words before sending. |
| 5 | The contract and the mock | 14/15 | `docs/api/README.md` (base path, auth header, one error shape, status codes, 29 endpoints with roles) and eight resource files with fields, limits, error answers and 88 examples. `node tools/contract-check.mjs` on a fresh mock: 88/88, every endpoint has an example. History: contract `168d8d2` → mock `f2bd4d5` → first front-end commit `0ddb1b7`. `mock/server.mjs` uses Node built-ins only and has the four modes. Every file has a `## Changes` section; no endpoint changed after the front end started calling it. |
| 6 | Responsive, semantic, valid | 4/5 | Every route at 360/768/1280 px: no sideways scroll, tap targets ≥ 44 px at 360 px, wide tables scroll in their wrapper, one `h1`, no skipped level, landmarks, buttons for actions and links for moving (AI-LOG § PA#3 entry 5). One point held back: the W3C checker result on the rendered HTML is not recorded here. |
| 7 | The brief and the rules file | 6/10 | `AGENTS.md` records the stack and the never list for React and the contract (`4f8641a`). `brief.md` holds the real prompts; the team's own instruction was one line ("do the assignment for me"), and the detailed working brief that covers the criterion's constraints and the checks was written by the assistant from the rubric, which `brief.md` says plainly. |
| 8 | AI-LOG.md | 7/10 | `## PA#3` with one entry per task, tool and request, and five specific corrections with the check that caught each (the 360 px width audit, the C1–C11 walk, the route audit on a fresh mock, `MOCK_MODE=empty`, reading `contract-check`'s comparison). Points held back: the log was written by the assistant at the end of one long session. |
| 9 | Commit history | 3/5 | Contract, then mock, each before the front-end code that uses them; then one commit per step group with messages that say what changed, all under the author's name. Points held back: the screens were written in one session and split into step-group commits when they were copied into the repository (stated in AI-LOG entry 5). |
| | **Total** | **84/100** | |

## What we did not manage

- The club's applicant time slots are fixed in `mock/data/campaign.json`; no screen edits them.
- Uploaded CVs are not stored by the mock; every CV opens the same sample PDF.
- No product-owner post is cited; the decisions in `FRONTEND.md` § 5 are the team's own.
- The W3C checker run on the rendered HTML of the main screens is not recorded.
