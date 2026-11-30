# PA#3 brief — what we gave the assistant

**Tool:** Claude (claude.ai, a session with the course project attached: the ClubFlow brief, the
PA#3 rubric and `contract-check`). Model: Claude Opus 5.5.

The PA#2 brief is in the history of this file (commit `a938672` and earlier).

## Prompt 1 — 30 Nov 2026, 08:24 (Trần Phước Tài)

> hiện tại tối nay tui cần hoàn thành PA3, thì bạn đọc yêu cầu rồi nói lại cho tui, nào tui kêu làm
> thì hãy làm

*(English: "Tonight I need to finish PA3. Read the requirements and explain them back to me; only
start when I tell you to.")* The assistant summarised the rubric. Follow-up questions in the same
session: whether every member must commit (no — commits carry the name of whoever did the work),
that commits must use the team member's own git name rather than the assistant's, and that `npm`
on this Windows machine has to be called as `npm.cmd`.

## Prompt 2 — 30 Nov 2026, 08:28 (Trần Phước Tài)

> bạn làm bài cho tui đi

*(English: "Do the assignment for me.")* The assistant read the repository, wrote the contract
(`docs/api/`, committed first), then the mock (`mock/`, committed second), and then wrote the
working brief below from the rubric. That brief is the instruction the front-end work follows; it
was committed with the rules file before the first line of front-end code.

## Prompt 3 — 30 Nov 2026, 09:46 (Trần Phước Tài)

> trước khi làm từng bước để điểm tốt hơn thì tui nghĩ tui cần chỉnh ngôn ngữ trong web thành tiếng việt,bạn
> đổi thành tiếng việt dùm tui, rồi tui sẽ làm nâng điểm lại sau

*(English: "Before working step by step on a better score, I think the web app's language should be Vietnamese.
Please change it to Vietnamese; I will do the score improvements afterwards.")* The rubric allows the text on
the screens to be Vietnamese; the documents stay in English. The constraints of the working brief above still
apply: no edits to `docs/api/` or `mock/`, the same endpoints, the checks at three widths and in the four mock
modes.

## Prompt 5 — 30 Nov 2026, 10:03 (Trần Phước Tài)

> tui nghĩ nên chỉnh thành giao diện tiếng anh cho đồng nhất

*(English: "I think the interface should be English, for consistency.")* The team decided to go back to English
everywhere — the screens and the API's texts — so that the app matches the documents, which the rubric requires in
English. Prompts 3 and 4 are undone with `git revert` (the history keeps both changes); the contract gets a line in
each `## Changes` for the second change of its texts.

## Prompt 4 — 30 Nov 2026, 09:55 (Trần Phước Tài)

The assistant reported that the text coming from the API (campaign content, room names, schedule reasons,
notification and error messages) was still English, and that changing it is a contract change: (a) keep it, or
(b) translate it. The answer:

> dịch luôn

*(English: "Translate it too.")* The team asked for this change to `docs/api/` and `mock/`, so it is done in the
contract's order: the contract first, with a line in each file's `## Changes`, then the mock, then
`contract-check` again. Field names, error codes and status values do not change; only the human-readable texts
and the sample names do.

## Working brief for the front end

### Goal

Build the whole main flow of ClubFlow, steps C1–C11 of the PA#3 rubric, as a React app in
`client/`, for the three roles (Executive, Applicant, Interviewer) and visitors. Every step must
be reachable from the app's own links and buttons, in the order of the flow, with the brief's
example data: Student A applies for Content (A01) and Communications (A02); a decision on one
never changes the other.

| Step | Role | What must work |
| --- | --- | --- |
| C1 | Visitor | The published campaign: description, dates, instructions, departments, positions with quotas and requirements. *Apply* sends a visitor to sign in and back. |
| C2 | Everyone | Sign in with a demo account, land on the role's home, sign out. |
| C3 | Executive | Campaign form with rows of departments and positions (add/remove). Save as Draft, Preview Campaign, Publish Campaign; a missing field or impossible dates keep the user on the screen with the reasons. |
| C4 | Executive | Interview setup: interviewers → positions, their available times, rooms from the list, one slot duration (15/20/30). |
| C5 | Applicant | The fixed form: student information, CV PDF ≤ 5 MB, statement ≤ 300 words, availability from the club's slots. A second position works; the same position again opens the existing application; a closed campaign shows the error and keeps the input. |
| C6 | Applicant | My applications: one row each, status, interview time and room once confirmed, result once published. Only their own. |
| C7 | Executive | Review: statistics, search, filter, sort, pagination, CSV export; a drawer beside the list with the CV and statement; internal note; Shortlist Candidate / Reject; closing the drawer keeps the filters; Continue to Interview Scheduling once one application is shortlisted. |
| C8 | Executive | Scheduling: date, time window, duration, generate. Rows Proposed / Unassigned (reason) / Conflict (what overlaps). Edit, Resolve, + Assign Slot; Save Changes; export the table. |
| C9 | Executive | Approve & Confirm Schedule: summary; refused while anything is Unassigned or in Conflict, naming them; afterwards read-only, editing and regeneration disabled, Confirmed state shown. |
| C10 | Interviewer | Their interviews and those CVs only; one assessment per interview. |
| C11 | Executive → Applicant | Record Pass/Fail per application, publish; the applicant sees it on that application and as an in-app notification. |

### Follow the contract

- `docs/api/` is the thing to follow. Call **only** the endpoints in the table of
  `docs/api/README.md`, with the fields and answers written there. If a screen needs something the
  contract does not have, **stop and say so** — do not invent an endpoint or a field.
- **Do not edit `docs/api/` or `mock/`.** If the mock and a screen disagree, the screen is wrong
  unless the team decides the contract is wrong; then the contract changes first with a line in
  `## Changes`.
- Relative `/api/...` paths only. `vite.config.js` proxies `/api` to `http://localhost:3001` for
  `npm run dev` and `npx vite preview`.
- Errors follow the one error shape: `error.code` decides what the screen does,
  `error.details` puts messages on the matching fields.

### Data on screens

- Nothing the user sees on a main-flow screen is written into a component: campaign, positions,
  applications, interviewers, slots, rooms, schedule, and every count (counts are computed from the
  lists the API returns, so in `empty` mode they read 0).
- Every screen that loads data shows a loading state, an error with a **Retry** button that loads
  again without reloading the page, and an empty state.
- One request per thing a screen loads; no repeated requests while waiting; no request per key
  press (the review list is filtered on the client, so search sends nothing).
- After an action (shortlist, save note, save draft, edit a row…), update the screen from the API's
  answer, without a page reload.

### Choices (do not add others without asking)

- React + Vite, React Router with `BrowserRouter`, plain CSS bundled by Vite (keep the PA#2
  palette), no form library, no other dependency.
- Auth: one context holding the user and the token, read through `useAuth()`; stored in
  `localStorage` so routes open directly and after a reload; sign-out clears it. A protected route
  sends a signed-out user to `/signin` and back after sign-in; another role's route shows a
  "not for your role" screen. A `401` from the API signs the user out and sends them to sign in.
- Forms: visible `<label>` on every input; check what the contract requires before sending; after
  the first try show one message per field next to it, tied with `aria-describedby` (including the
  fields inside the rows of positions); show a `400`'s `details` on the matching fields; keep what
  the user typed after an error; disable the submit button while a request is out.

### Semantic and responsive (as in PA#2)

- Landmarks, a skip link, one `<h1>` per screen, no skipped heading levels, a `document.title` per
  screen. Links for moving (`<a href>`), buttons for actions.
- Mobile first; usable at 360, 768 and 1280 px with no horizontal scroll; wide tables scroll inside
  their own wrapper; buttons and stand-alone links at least 44 px tall at 360 px. The review drawer
  and the list both stay readable at every width.
- The brief's *Fix these* list: one timeline on every screen (all dates come from the API), each
  screen's own title, counts that add up, real conflicts only, no person both applicant and
  interviewer, nothing that says "verified", no template footer.

### How done is checked

1. Walk C1–C11 in order with the demo accounts in `FRONTEND.md`, through the app's own links and
   buttons.
2. Restart the mock with `MOCK_MODE=slow`, `error`, `empty` and open every data screen: loading,
   error + Retry (then Retry with the mock back in `normal`), empty messages and zero counts.
3. Open every route of the Routes table in `FRONTEND.md` directly and after a reload, signed out
   and signed in as each role.
4. Check 360, 768 and 1280 px: no horizontal scroll, tap targets, one `<h1>`.
5. Read the mock's request log against the contract; run `node tools/contract-check.mjs` on a fresh
   mock; `git diff -- docs/api mock` shows nothing unasked.
6. `npm run build`; the marked app is `client/dist/`.
