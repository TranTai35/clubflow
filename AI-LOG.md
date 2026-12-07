# ClubFlow PA#2 AI Log

This log records assistant requests, resulting changes, and the checks reported so far. Source inspection and browser verification are listed separately. The final responsive and validation pass is still to be recorded.

## 1. Create Recruitment Campaign

- **Tool** — ChatGPT.
- **Request** — Build the first page using static HTML and plain CSS under the supplied rules and PA#2 constraints.
- **Changed** — The assistant created `index.html` and the first version of `styles.css`. The form presents campaign dates, instructions, a position, native preview controls, and a relative link to the review page.
- **Rejected or corrected** — The first version had date-only application fields and showed an interview day without slots. Comparing the page with the business specification exposed both gaps. The follow-up requested updates to both fields. The revised page added opening and closing times and three 20-minute interview slots.
- **Checks recorded** — The assistant checked the heading, form labels, relative links, and absence of JavaScript from source. The student reported zero W3C validation errors for the campaign page before the interface was translated. The final English version still needs its validation result recorded.

## 2. Shared visual guidance

- **Tool** — ChatGPT.
- **Request** — Describe the visual style used on the campaign page so the other pages can match it.
- **Changed** — The assistant wrote `DESIGN_GUIDE.md` with the existing color and spacing variables, reusable CSS classes, shared navigation, layout guidance, and an example prompt.
- **Rejected or corrected** — No style change was requested at this stage. The guide was later updated to require English UI copy.
- **Checks recorded** — The assistant compared the documented CSS tokens and class names with the source stylesheet.

## 3. Application Review

- **Tool** — ChatGPT.
- **Request** — Build `review.html` with the shared style, separate application and applicant totals, position and status filters, application details, and the link to scheduling.
- **Changed** — The assistant added five sample records for four applicants, an in-page detail view, CSS filters, and sample screening controls. The stylesheet was extended for the list and detail panel.
- **Rejected or corrected** — The original delivery links did not download for the student. The student asked for both files again. The assistant provided a two-file ZIP as well as individual download links.
- **Checks recorded** — The assistant checked that the totals matched the records, the submission dates fell inside the campaign window, the labels and fragment targets existed, and `index.html` linked to `review.html`. Browser checks at the three widths were not confirmed.

## 4. English interface

- **Tool** — ChatGPT.
- **Request** — Translate the website in the uploaded ZIP into English.
- **Changed** — The assistant translated UI labels, accessible names, buttons, status text, and sample content in `index.html` and `review.html`. It preserved Vietnamese applicant names and updated `DESIGN_GUIDE.md` for the next screen.
- **Rejected or corrected** — Vietnamese UI copy was superseded by the student's English-language requirement.
- **Checks recorded** — The assistant compared the translated HTML with the previous version for matching structure, links, form attributes, and date values. It also checked for remaining Vietnamese UI text apart from proper names. The effect of longer English labels on responsive layout still needs browser verification.

## 5. Interview Scheduling

- **Tool** — ChatGPT.
- **Request** — Build the next page, `schedule.html`, using the shared design and the established campaign and review data.
- **Changed** — The assistant added scheduling controls, a sample draft, two overlapping assignments for CF-101 and CF-104, an unassigned CF-103 record, an embedded CSV export, and a separate resolved and confirmed example.
- **Rejected or corrected** — The current draft keeps confirmation disabled while CF-102 is pending and the draft has conflicts and an unassigned record. The resolved example demonstrates confirmation separately.
- **Checks recorded** — The assistant checked relative links, form labels, the interview date, the shortlisted roster, status totals, the actual time overlap, and the exported CSV data from source. Responsive rendering and W3C validation were not confirmed.

## 6. Submission documentation

- **Tool** — ChatGPT.
- **Request** — Draft `AI-LOG.md`, `brief.md`, and `PROTOTYPE.md` with the supplied roster.
- **Changed** — The assistant organized the original build prompts, described the prototype and its limitations, and drafted this log from the conversation.
- **Checks recorded** — The team names and student IDs came from the student's message. The final verification evidence will be added after the student runs the checks.

## 7. Documentation commit and final-check preparation

- **Tool** — ChatGPT.
- **Request** — Keep the AI log and brief current during PA#2 and advise on the next step after the documentation commit.
- **Changed** — The assistant added this entry and copied the original request into `brief.md` with an English translation. The student reported adding and committing the three documentation files.
- **Checks recorded** — This exchange produced no new browser or W3C results. The next check is the complete three-page flow with JavaScript disabled, starting at 360 px. Evidence and any fixes will be recorded after testing.

## 8. Review the 360 px test evidence

- **Tool** — ChatGPT.
- **Request** — Record the student's report that all three pages showed no issues at 360 px and review the supplied screenshots.
- **Checks recorded** — The student reported a visual pass at 360 px for `index.html`, `review.html`, and `schedule.html`. The assistant reviewed the supplied sectional captures and saw no obvious horizontal clipping or overlapping in the areas shown. The review details sit below the list, and the two conflicting assignments are readable in the scheduling view.
- **Changed** — Recorded the student-reported result in this log and appended the original message to `brief.md`. The 13 supplied images are sectional captures. The submission still needs one full-page capture per page at 360 px. The images do not establish JavaScript status, tap-target measurements, or validator results.

## 9. Set the remaining viewport sizes

- **Tool** — ChatGPT.
- **Request** — Confirm whether 768 × 800 px and 1280 × 800 px are suitable for the remaining responsive checks.
- **Changed** — Recorded 800 px as a convenient viewport height. The required widths are 768 and 1280 px, and full-page captures should include the whole document.
- **Checks recorded** — No new test results were reported in this exchange.

## 10. Review the 768 px and 1280 px test evidence

- **Tool** — ChatGPT.
- **Request** — Record the student's report that all three pages looked normal and did not overflow at 768 px and 1280 px.
- **Checks recorded** — The student reported that `index.html`, `review.html`, and `schedule.html` had no visual overflow at both widths. The assistant reviewed 12 sectional screenshots. In the areas shown, the layout appears readable and there is no obvious horizontal clipping or overlap. The 1280 px review view shows the application list beside its detail panel. The schedule shows two cards per row at 768 px and three at 1280 px.
- **Changed** — Added the student-reported checks and screenshot review to this log and the original message to `brief.md`. The supplied images show sections of the pages. Full-page captures, JavaScript state, console measurements, and HTML validator results have not been confirmed in this exchange.

## 11. Verify the HTML validation results

- **Tool** — ChatGPT.
- **Request** — Review the three HTML validator screenshots and record that the student saved the responsive screenshots.
- **Checks recorded** — The three supplied screenshots show Nu HTML Checker v26.11.9 results for `index.html`, `review.html`, and `schedule.html`. Each result reports zero errors and zero warnings. The student reported saving the responsive screenshots in the screenshot folder. The exact count and filenames of the responsive files in the repository have not been inspected.
- **Changed** — Recorded the validation results and added the original message to `brief.md`. Use `checks/validator-index.png`, `checks/validator-review.png`, and `checks/validator-schedule.png` as evidence paths after saving the files under those names.

## 12. Audit the evidence and draft the self-assessment

- **Tool** — ChatGPT.
- **Request** — Use the terminal output to identify submission evidence and prepare the self-assessment.
- **Checks recorded** — The pasted directory listing contains three correctly named validator screenshots and 25 sectional responsive screenshots. None of the nine required unsuffixed full-page filenames appears in the listing. The Git output shows the rules commit and a separate commit for each page. `checks/` and `screenshots/` were untracked when the commands were run, and the listed history has no separate responsive-pass commit.
- **Changed** — Drafted `SELF_ASSESSMENT_REPORT.md` with a provisional score of 84/100, linked the available evidence, and flagged what to revise after capturing the required images and committing the evidence.

## 13. Clarify the screenshot deliverable

- **Tool** — ChatGPT.
- **Request** — Determine whether the 25 sectional screenshots can serve as the submission screenshots.
- **Checks recorded** — The rubric specifies nine full-page captures, one per page at each required width, with JavaScript disabled for static pages.
- **Changed** — Recorded that the sectional screenshots are supplementary visual evidence. The submission still needs the nine full-page files with the required names.

## 14. Locate the full-page capture command

- **Tool** — ChatGPT.
- **Request** — Identify where to click in the supplied Chrome DevTools screenshot.
- **Checks recorded** — The screenshot shows the DevTools menu with **Run command** visible above **More tools**.
- **Changed** — Documented the route through **Run command** to **Capture full size screenshot**. No new full-page captures were supplied with this question.

## 15. Review the full-page captures and prioritize final checks

- **Tool** — ChatGPT.
- **Request** — Review the new full-page screenshots and identify improvements that could raise the PA#2 score.
- **Checks recorded** — The nine attached files cover all combinations of three pages and three labeled viewport widths. All show the page from its header to its footer. The mobile and desktop layouts differ as expected. The uploaded PNGs have been presented at varying pixel dimensions, so the filenames and layout are visual evidence, while the browser viewport, overflow, tap targets, and contrast still need independent measurement. The campaign setup shows only Front-End Web Development, but the review and schedule also reference Web Interface Testing.
- **Changed** — Updated the self-assessment to cite the nine full-page filenames and raised the provisional responsive claim from 20/25 to 23/25. The provisional total is 87/100. Recommended aligning the advertised positions and running the final responsive and accessibility checks before committing the evidence.

## 16. Record responsive console and form accessibility results

- **Tool** — ChatGPT.
- **Request** — Record the student's completed responsive checks and form-field accessibility check.
- **Checks recorded** — The student reported that the responsive checks returned the expected results at the three target widths. The reported Console results matched the configured viewport widths and showed no horizontal overflow. The student also reported that the form inputs passed the accessibility check. Specific mobile target heights, a complete keyboard pass, and contrast ratios were not supplied separately.
- **Changed** — Added the results to this log and updated the responsive claim to 24/25. The provisional total is 88/100. The evidence commit is still to be cited.

## 17. Verify the evidence commit and finalize the score

- **Tool** — ChatGPT.
- **Request** — Use the final test-evidence commit to complete the self-assessment.
- **Checks recorded** — The student's terminal output shows that commit `d8b57de` added nine full-page responsive screenshots and three Nu HTML Checker screenshots under the required filenames. The earlier log shows the rules commit and separate commits for the three pages.
- **Changed** — Added `d8b57de` to the self-assessment as the dedicated responsive-pass commit. Raised the Git-history claim from 4/5 to 5/5 and finalized the self-assessed total at 89/100. This entry records the supplied Git output. It does not add new browser measurements.

## 18. Strengthen the three-screen workflow

- **Tool** — ChatGPT.
- **Request** — Improve the implementation and evidence for the three linked screens criterion, previously self-assessed at 16/20.
- **Checks recorded** — Compared the supplied PA#2 brief and the prototype. The campaign omitted Web Interface Testing, application details showed text in place of attached PDFs, and the resolution controls did not lead to the resolved schedule example.
- **Changed** — Prepared a patch archive with both advertised positions, native Publish Campaign navigation to Review, five local fictional CV PDFs, and a route from the sample conflict and save actions to the resolved schedule and confirmation example. Updated `PROTOTYPE.md` to describe these behaviors. All examples remain static.
- **Verification** — Checked the HTML source links and labels, matching position names, PDF contents and rendered PDF previews, schedule status counts, and ZIP contents. Browser interactions, responsive checks, and W3C validation for the revised HTML are pending. The earlier score and evidence refer to the version before this patch.

## 19. Record the upgraded workflow test and refreshed evidence

- **Tool** — ChatGPT.
- **Request** — Record the successful workflow test and refreshed evidence, then prepare the commit instructions.
- **Checks recorded** — The student reported that the upgraded three-screen flow worked and provided nine refreshed full-page screenshots for the three target widths. The Campaign captures show both positions. The new Nu HTML Checker captures for `index.html` and `review.html` visibly report zero errors and zero warnings. The new `schedule.html` capture ends before the result, so its outcome cannot be verified from that attachment.
- **Changed** — Raised the provisional three-screen claim to 19/20 based on the reported workflow test and revised prototype evidence. The provisional total is 92/100. The upgraded evidence commit and the complete `schedule.html` validation screenshot are pending.

## 20. Record the upgraded workflow commit

- **Tool** — ChatGPT.
- **Request** — Record the upgraded workflow commit and clarify whether the final three documentation files were included.
- **Checks recorded** — The terminal output shows commit `f0ad3b8` on `feat/pa2-schedule`. The staging command selected the three pages, stylesheet, prototype guide, attachments, and screenshot folders. It did not list `AI-LOG.md`, `brief.md`, or `SELF_ASSESSMENT_REPORT.md`. The commit includes a replacement `checks/validator-schedule.png`. The terminal output does not show the validator result itself.
- **Changed** — Cited `f0ad3b8` in the self-assessment and documented a separate commit for the three final documentation files.

## 21. Audit the submission ZIP

- **Tool** — ChatGPT.
- **Request** — Check the completed submission ZIP after replacing the Schedule validator screenshot.
- **Checks recorded** — Opened the supplied ZIP and verified its integrity, the `clubflow/` folder, Git history through documentation commit `509903d`, the three HTML pages, stylesheet, documentation, five local CV PDFs, nine full-page screenshots, and three validator screenshots. The relative links and in-page fragment targets resolve in the extracted files. All three validator captures visibly show zero errors and zero warnings.
- **Changed** — Updated the self-assessment to reflect the confirmed Schedule result, retaining the total of 92/100. The supplied ZIP still contains the earlier wording and should be recreated after the updated documents are committed.

## PA#3

All PA#3 entries use the same tool: **Claude (claude.ai session with the course project attached; model Claude
Opus 5.5)**, which worked in its own sandbox and wrote into the repository through the desktop app. Commits are
under Trần Phước Tài's git identity, as he asked. The assistant could not `npm install` in its sandbox, so it
checked the screens with a test-only stand-in for `react-router-dom` bundled by esbuild (never committed), then
Trần Phước Tài ran the real Vite build on his machine (entry 8).

### 1. Explain the PA#3 rubric

- **Tool** — Claude.
- **Request** — "Read the requirements and explain them back to me; start only when I say so" (prompt 1 in `brief.md`), then questions on who must commit and on commit names.
- **Changed** — Nothing in the repository. The assistant summarised the rubric (steps C1–C11, contract → mock → screens order, hand-in files, scoring, honesty adjustment).
- **Rejected or corrected** — None. Tài asked that commits carry his own git name, not the assistant's; the assistant used the repository's configured identity (`Tran Phuoc Tai`) and added no assistant attribution to the messages.
- **Checks** — Compared the summary with `PA3-rubric-react-front-end.pdf` and the ClubFlow brief.

### 2. Write the API contract (`docs/api/`, commit `168d8d2`)

- **Tool** — Claude.
- **Request** — "Do the assignment" (prompt 2). The assistant started with the contract, before any front-end code.
- **Changed** — `docs/api/README.md` (base path, bearer token, one error shape `{error: {code, message, details}}`, status codes, the table of 29 endpoints with roles) and eight numbered files whose 88 examples follow the brief's story when sent in order to a fresh mock. `FRONTEND.md` started with the team and the Demo accounts table that `contract-check` signs in with.
- **Rejected or corrected** — Two answer examples would have failed `contract-check` although the mock was right: in `06-interviews.md` the Executive's interview list showed `assessment` as an object, and in `05-schedule.md` the *resolve A02* answer listed two rows and then `…`. The tool compares every later list item with the last item shown, so the unassessed interviews (`assessment: null`) and the unassigned A05 row (`interviewer: null`) would have been reported as a shape error. Caught by reading the `compare()` function of `contract-check.mjs` before the first run; the examples were rewritten (`"assessment": …`, all five rows shown) before the commit.
- **Checks** — `node tools/contract-check.mjs` against the mock (entry 3): 88/88, every endpoint of the table has an example, and every value note is only the PDF body of the CV download.

### 3. Build the mock (`mock/`, commits `f2bd4d5`, `1c9e546`)

- **Tool** — Claude.
- **Request** — Same session: a mock that answers exactly as the contract, with Node built-ins only.
- **Changed** — `mock/server.mjs` (routing, bearer `token-<user id>` that survives restarts, multipart parsing for the CV, the four `MOCK_MODE`s, one log line per request) and `mock/data/` (users, rooms, campaign, setup, eight applications and a sample PDF). `tools/contract-check.mjs` copied from the assignment.
- **Rejected or corrected** — When the assistant copied the mock into the repository, its file transfer reused an earlier archive name and delivered the old archive (the contract) instead; `git add mock` then failed with *pathspec 'mock' did not match any files*. Caught by git; the assistant sent the files under a new archive name and committed them. No file in `docs/api/` changed (`git diff -- docs/api` was empty).
- **Checks** — `contract-check` 88/88 in the assistant's sandbox and again in the repository on Tài's machine, through the desktop app's shell (`node mock/server.mjs` + `node tools/contract-check.mjs`). `MOCK_MODE=error` → `500` with the error shape except sign-in; `empty` → `{"items": []}` but `GET /api/applications/A01` still answers; `slow` → about 2 s per answer.

### 4. Rules file and brief (commit `4f8641a`)

- **Tool** — Claude.
- **Request** — Same session, before the screens.
- **Changed** — `AGENTS.md` rewritten for React, the contract and the never list; `brief.md` replaced with the PA#3 prompts and the working brief the front-end work followed (the PA#2 brief stays in the history).
- **Rejected or corrected** — None; written from the rubric's criterion 7 list.
- **Checks** — Every constraint of criterion 7 appears in `brief.md` (contract only, stop when missing, no edits to `docs/api/` or `mock/`, relative `/api`, no data in components, three data states, router/form/CSS choices, no new dependency, semantic/responsive rules, how done is checked).

### 5. Front end C1–C11 (commits `0ddb1b7` … `ca168e1`)

- **Tool** — Claude.
- **Request** — Build C1–C11 following `brief.md` and `docs/api/`.
- **Changed** — `client/`: Vite + React Router app, `auth.jsx` (one context, `useAuth()`, `RequireRole`, sign-out on `401`), `lib/api.js` (relative paths, the error shape), `useResource` (loading/error+Retry/empty, one request per thing), form fields with tied errors, and the screens of the three roles. The assistant wrote all screens in one sandbox session; when copying them into the repository it committed them in step groups (C1–C2, C5–C6, C3–C4, C7, C8–C9, C10–C11) with an `App.jsx` that only routes the screens of that group, so each commit builds on its own. That split was made at copy time, not while the screens were written.
- **Rejected or corrected** —
  1. *Review screen scrolled sideways at 360 px.* The width audit (`scrollWidth − clientWidth` per route) measured 270 px on `/executive/applications` and `?open=A01`. Nothing outside the table wrapper was wider than the viewport; the cause was the visually hidden `Review A01` texts inside the table, which are absolutely positioned and escaped the scroll wrapper, plus grid columns that grew to the table's width. Fixed with `.table-wrap { position: relative }` and `minmax(0, 1fr)` columns on `.page`, `.panel`, `.form` and the review layout (`client/src/styles.css`). The audit then showed 0 at 360, 768 and 1280 px on every route.
  2. *A refused confirmation stayed on screen after it was fixed.* In the walk, after **Resolve A02** and **+ Assign Slot** for A05 the box *Confirmation refused … A01, A02, A05* was still shown under a draft with 0 conflicts. Fixed: any new schedule answer from the API clears the old refusal (`Scheduling.jsx`, `setSchedule`).
  3. *Applicant text contradicted the interview.* After C9, My applications said *Your interview time appears here once the schedule is confirmed* next to the confirmed time. Caught in the walk's output for C11; `screeningText()` now takes the interview (`statusText.js`).
  4. *An interview route opened before C9 showed an error.* The route audit on a fresh mock listed `/interviewer/interviews/A01` as *Could not load … There is no interview for A01* with a Retry button. A `404` there means "not yet", so the screen now says *There is no interview for A01 yet* (`InterviewDetail.jsx`).
  5. *Campaign form in `empty` mode.* With `MOCK_MODE=empty` the departments section was a blank area; it now says *No departments yet*.
  6. *Signing in as another role landed on the previous user's page.* Found only with the real React Router (entry 7): the walk signed out of `/applications/A09` as `studentE`, signed in as `exec`, and landed on `/applications/A09` — *Not available for your role*. With the real router the page being left still rendered its sign-in redirect, remembering `/applications/A09` as the page to come back to. The assistant's stand-in router had hidden this. Fixed in a separate commit: after sign-in the app returns to the remembered page only if it belongs to the signed-in role (`roleOfPath` in `auth.jsx`, `SignIn.jsx`).
- **Checks** — A Playwright walk of C1–C11 through the app's own links and buttons (button names from the brief: Publish Campaign, Shortlist Candidate, Resolve, + Assign Slot, Save Changes, Approve & Confirm Schedule); every route opened directly at 360/768/1280 px (one `h1`, no skipped heading level, landmarks, labels, tap targets ≥ 44 px, no sideways scroll); the four mock modes (empty lists and zero counts, error + Retry, then Retry with the mock back in `normal` loads without a page reload, loading visible in `slow`); the mock log in `slow` mode shows one request per thing a screen loads; the rendered pages have no duplicate ids, no broken ARIA references and no nested interactive elements; the source calls only the 29 endpoints of the contract and no absolute URL; `git diff -- docs/api mock` empty after the front-end work.

### 6. Documentation (`FRONTEND.md`, `AI-LOG.md`, `SELF_ASSESSMENT_REPORT.md`)

- **Tool** — Claude.
- **Request** — Same session.
- **Changed** — `FRONTEND.md` sections 1–7 (routes with their endpoints, a walk of C1–C11, the team's decisions where the brief leaves room, libraries, what is not done), this log, and the PA#3 self-assessment.
- **Rejected or corrected** — The product-owner section has no links: no post was found that answers these points, so the decisions are listed as the team's own instead of citing posts.
- **Checks** — Every route in the Routes table was opened by the audit above; the Demo accounts table is the one `contract-check` signs in with.

### 7. Real build and checks against it

- **Tool** — none for the build: Trần Phước Tài ran `npm.cmd install` and `npm.cmd run build` in `client/` on his Windows machine (Vite 6.4.6, 68 modules, `dist/assets/index-DkOJEtr9.js`, no error; `package-lock.json` created). Claude for the checks.
- **Request** — Check the real build, not only the assistant's test build.
- **Changed** — `package-lock.json` committed. The assistant copied the installed `react-router`/`react-router-dom` 7.18.7 packages (plain JavaScript) into its sandbox, rebuilt with them and repeated every check; this found correction 6 of entry 5. After that fix Tài rebuilt `client/dist/` (entry 8).
- **Rejected or corrected** — Correction 6 of entry 5.
- **Checks** — With the real router: the C1–C11 walk, the route audit at 360/768/1280 px, the HTML checks, and the four mock modes (Retry reloads without a page reload; loading visible in `slow`; one request per thing loaded) all passed.

### 8. Rebuild `client/dist/` after the fix

- **Tool** — none: Trần Phước Tài ran `npm.cmd run build` after commit `dc58818` (Vite 6.4.6, `dist/assets/index-BND3CnPL.js`). Claude for the checks.
- **Request** — Build the hand-in after the last source change.
- **Changed** — `client/dist/` committed.
- **Rejected or corrected** — None.
- **Checks** — The assistant served this exact `dist/` with a static server that falls back to `index.html` and forwards `/api` to a fresh mock (what `vite preview` and the marking server do): the C1–C11 walk passed, every route at 360/768/1280 px had no sideways scroll and one `h1`, and `node tools/contract-check.mjs` answered 88/88.

### 9. Vietnamese screen text (prompt 3)

- **Tool** — Claude.
- **Request** — Prompt 3 in `brief.md`: change the web app's language to Vietnamese. Committed `brief.md` (`ae354e1`) before the change.
- **Changed** — Every text written in `client/` is Vietnamese: headings, labels, buttons, hints, client-side error messages, status names, the menu, `document.title` of each screen, `<html lang="vi">`, and dates shown as `dd/mm/yyyy`. `FRONTEND.md` § 4 names the Vietnamese buttons, with the brief's names in brackets. No file in `docs/api/` or `mock/` changed.
- **Rejected or corrected** — The assistant's text scan after the change still found English on screen, all of it from the API (the campaign content, statements, room names, schedule reasons, notification and error messages). These live in `mock/data/` and the contract's examples, so the assistant did not change them on its own: translating them is a contract change for the team to decide (README rule: contract first, with a line in `## Changes`).
- **Checks** — A scan of the visible text, `placeholder`, `aria-label` and titles of every route (only API data left in English); the C1–C11 walk again with the Vietnamese button names; the 360/768/1280 px audit (no sideways scroll, tap targets ≥ 44 px with the longer Vietnamese labels); the HTML checks (no duplicate ids or broken ARIA references); `git diff -- docs/api mock` empty.

### 10. Vietnamese texts from the API (prompt 4 — a contract change)

- **Tool** — Claude.
- **Request** — Prompt 4 in `brief.md` ("dịch luôn": translate the API's texts too), recorded in `7f62f28` before the change.
- **Changed** — In this order, each its own commit: (1) `docs/api/` — every error `message`, the `details` messages, schedule `reason`s, notification messages and the sample texts in the examples are Vietnamese, with a dated line in the `## Changes` of every file; (2) `mock/data/` and `mock/server.mjs` — the same texts and the sample names (rooms, campaign, departments, positions Nội dung / Truyền thông / Tổ chức sự kiện, statements). Field names, `code` values, status values, paths and roles did not change, so no front-end file changed. `FRONTEND.md` and this report name the new sample values.
- **Rejected or corrected** — After the first pass `contract-check` still answered 88/88 but printed value notes: `faculty` was "Báo chí và Truyền thông" in the example and "Journalism and Communication" in the answer, and the same for the statement. The assistant had translated the JSON values but not the values inside the `curl -F` upload examples, so those examples no longer told the truth. Fixed in the contract before committing; the next run had no value note except the CV's PDF body.
- **Checks** — `node tools/contract-check.mjs` on a fresh mock: 88/88, no value notes; the C1–C11 walk; the text scan of every route found no English left on screen; `git diff --stat -- client` empty for these commits.

### 11. Back to English (prompt 5)

- **Tool** — Claude.
- **Request** — Prompt 5 in `brief.md`: make the interface English again, for consistency with the documents. Recorded in `a7c10d3` before the change.
- **Changed** — Prompts 3 and 4 undone with `git revert`, in the contract's order: `6b58585` reverts the contract's values (from `bf15e79`) and adds a dated line to the `## Changes` of every file in `docs/api/`; `c84ea11` reverts the mock (`fbdc845`); `1e3b311` reverts the screens (`80003cf`). `FRONTEND.md` and `SELF_ASSESSMENT_REPORT.md` are back to their English sample names. The history keeps both translations and both reverts.
- **Rejected or corrected** — None.
- **Checks** — `git diff c1f01bb HEAD -- client mock` is empty, so the source is exactly the one `client/dist/` was built from in entry 8 (no rebuild needed); `git diff c1f01bb HEAD -- docs/api` is only the nine new `## Changes` lines; `node tools/contract-check.mjs` on a fresh mock: 88/88.

### 12. Walk the main flow by hand, role by role

- **Tool** — Claude, for the instructions and for the checks it ran in Chrome. The walk itself was done by Trần Phước Tài in his own browser, signed in as each role in turn, with the mock running on his machine.
- **Request** — "What do I test with?", then step by step: sign-in and protected routes (A1), Executive (A2), Applicant (A3), Interviewer (A4), results (A5). Nothing was changed in the repository by this entry.
- **Changed** — Nothing. Everything Tài reported below was checked against the code and the contract before deciding whether it was a defect.
- **Rejected or corrected** — Five things looked wrong and were not defects, so nothing was changed:
  1. *Campaign form saved with an empty name.* Tài pressed **Publish Campaign** first (refused, field errors shown), then **Save as Draft**, which saved, and the overview showed "Untitled campaign". The contract says a draft is only checked for length (`validateCampaignDraft`), and only Publish needs the name. The Publish check, not the draft, is the one that must refuse.
  2. *Only 2 of 5 applications scheduled.* With the window 09:00–09:40 and 30-minute slots, each interviewer has room for one slot and there are two rooms. Every Unassigned row gave its reason. With 20 minutes and 09:00–12:00, three were placed; A07 and A08 stay unassigned because their free times do not overlap the Event Operations interviewer's.
  3. *No notification after applying.* The contract (`08-notifications.md`) creates one only when the schedule is confirmed and when a result is published; after confirming, the Applicant had them.
  4. *The CV looked like a download link only.* The frame and the download both worked on Tài's browser when he looked again; the downloaded file is the mock's one sample PDF for every CV.
  5. *The interface looked Vietnamese after signing in as an Applicant.* The built files contain no Vietnamese text. Chrome's page translation had translated the screen (machine wording such as "Được chọn vào danh sách rút gọn" for *Shortlisted*, and menu items it skipped stayed English). Translation was turned off; no code change.
- **Checks** — The whole flow ran to the end: Executive review, schedule confirmed with a refusal first (`Applications are still open`, `A02: Not reviewed yet`) that went away once applications were closed and every application reviewed; Applicant saw the interview time and the two notifications, then the published results; Interviewer saw only the two interviews of his position, was refused an empty assessment (three field errors), and could not change a submitted one. The refusal message cleared after the cause was fixed.

### 13. Interview setup: the 5-minute mark

- **Tool** — Claude. Commit before the request: `ffe3cbe` (clean working tree).
- **Request** — Tài sent a screenshot of the Interview setup form (From 04:01 PM, To 04:04 PM, both showing *Enter a time between 07:00 and 20:00*) and asked why adding a time range gave an error.
- **Changed** — `client/src/pages/executive/InterviewSetup.jsx` (commit `1474d80`): the time check now also requires a multiple of 5 minutes, and the message says so (*Enter a time between 07:00 and 20:00, on a 5-minute mark (for example 16:05).*). No file in `docs/api/` or `mock/` changed.
- **Rejected or corrected** — The assistant's first answer was wrong. It typed 04:01 PM and 04:04 PM in Chrome, saw no error and said the message was a transient value while typing (Chrome's time field is AM until PM is chosen). Tài answered that the error only appeared when he pressed **Save setup**. The assistant then read the mock (`toMin(t) % 5 === 0`, line 549 of `mock/server.mjs`) and the contract (`02-setup.md`, "07:00–20:00, on a 5-minute mark"): the API refused 16:01 with a 400, the screen showed the API's message, and that message is true of 16:01, so it misled. The screen did not check what the contract requires before sending.
- **Checks** — Tài rebuilt and retried: 04:01 PM shows the new message next to the field before anything is sent; 04:05 PM and 04:10 PM save (*Interview setup saved.*) and are still there after F5.

### 14. W3C check and the favicon

- **Tool** — Claude (Chrome for the checks). Tài ran the Nu Html Checker first with HTML he copied from the dev server.
- **Request** — "I checked and got this" (three messages with screenshots), then "can you do it for me".
- **Changed** — `client/index.html` (commit `3cc2874`): the spaces in the `data:` URL of the icon link are `%20` now; the icon is the same. `client/dist/` rebuilt by Tài and committed twice (`5be247c` for entry 13, `784bb97` for the favicon).
- **Rejected or corrected** — Of the three messages in Tài's screenshots, two were not defects: *Start tag seen without seeing a doctype first* (copying `outerHTML` leaves out `<!doctype html>`; the file has it) and *The type attribute for the style element is not needed* (the `<style data-vite-dev-id=…>` that Vite's dev server injects; the build links a CSS file). The third was real: *Bad value for attribute href on element link … Space is not allowed*.
- **Checks** — On the built app at port 4173, signed in as the right role, after the data was on screen, with the doctype added and the browser extension's elements (`g0-…`) removed from the copy: Nu Html Checker (vnu 26.11.28) reports no errors or warnings for the Campaign page, Application review (Executive, 5 rows) and My applications (Applicant, 2 cards).

### 15. The four mock modes and the widths, run in Chrome

- **Tool** — Claude in Chrome, while Tài restarted the mock in each mode and watched the screen.
- **Request** — "You test it, I will watch and say if something looks odd."
- **Changed** — Nothing.
- **Rejected or corrected** — None needed. Two readings that could be mistaken for defects: after Tài restarted the mock to change mode the data was back to the seed (no confirmed schedule, so Results and My interviews were empty); and typing in the Application review search sends no request because the screen loads the list once and filters it in the page, so the mock log shows one `GET /api/applications` when the screen opens and nothing while typing.
- **Checks** — `empty`: every list screen of the three roles says what is missing and every count is 0 (Application review, Scheduling, Results, My applications, Notifications, My interviews). `slow`: each screen shows *Loading …* and then its data. `error`: each screen shows *Could not load … (MOCK_MODE=error)* with **Retry** (nine screens and the public campaign); sign-in still works in that mode; with the mock back to normal, **Retry** on the campaign loaded it without a page reload. Widths: every route of the three roles loaded in a frame of 360, 768 and 1280 px had `scrollWidth` equal to `clientWidth`, one `h1`, no input without a label and no duplicate id (the interview detail only in its "no interview yet" state, because the schedule was no longer confirmed). Tab moved through every button and field in order, as Tài confirmed.

## PA#4

### 1. Server foundation: skeleton, env, schema, seed (issue #6, PR #12, commits `3997938` … `230b9e4`)

- **Tool** — Claude Code in the Claude desktop app (model Claude Opus 5.5), working on Nguyễn Đặng Hoàng Khang's machine. Commits are under Khang's git identity, with a `Co-Authored-By: Claude` line.
- **Request** — "Look through the folder and do the part I was given", then the link to issue #6 once the assistant reported that no file in the repository said what Khang's part was.
- **Kept** — The issue's list and order, one commit per part: `server/package.json` + lockfile (express 5, pg, bcryptjs, jsonwebtoken, multer; none has an install script), `.gitignore`, `server/.env.example`, `server/src/config.js`, `server/db/schema.sql`, the Express skeleton (`src/app.js`, `src/index.js`, `src/db.js`, `src/errors.js`), and `server/scripts/seed.js`. Choices the assistant made where the issue leaves room, which Khang has to be able to explain:
  - `server/.env` is loaded with Node's own `process.loadEnvFile` (Node ≥ 20.12), so no `dotenv` dependency; a variable already set in the environment wins over the file.
  - The schema keeps the published campaign in tables (`campaigns`, `departments`, `positions`, `slots`) and the Executive's unpublished draft as one JSONB value (`campaigns.draft`, `NULL` when it equals the published version). Interview-day times are `TEXT 'HH:MM'` with a CHECK, as the contract writes them; `DATE` columns are read back as `YYYY-MM-DD` text (`pg.types.setTypeParser` in `db.js`).
  - The seed reads `mock/data/` itself instead of a copy, so the server's seed and the mock cannot drift apart; the A01 note comes from `docs/decisions.md`. It drops the ClubFlow tables and runs the schema in one transaction, which makes a second run give the same state. Every seeded CV is the mock's `sample-cv.pdf`, stored as `<id>.pdf` in `UPLOAD_DIR`; other PDFs in that folder are removed.
- **Rejected or corrected**
  1. *A comparison that proved nothing.* The first check that two seeds give the same state compared two empty files: the dump script ran from the scratchpad, where `pg` cannot be imported, and `cmp` printed "same". Caught by reading the error above the result; the dump was rerun from `server/` (9058 bytes each) before anything was reported.
  2. *A seed message that was not true.* The seed's failure message said "the database was not changed", but the CV files are written after the transaction commits. Changed to "Seed failed." before the commit.
  3. *A beta PostgreSQL.* The newest `@embedded-postgres/windows-x64` package was PostgreSQL 19 beta; the test used 17.12 instead.
- **By hand** — Khang chose the issue, chose to test on a temporary PostgreSQL rather than install one, created PR #12 on GitHub with the title and description the assistant wrote (`gh` was not signed in yet), and signed in `gh` afterwards. The code itself was written by the assistant.
- **Checks** — On a temporary PostgreSQL 17.12 (in the scratchpad, outside the repository, deleted afterwards), with a `server/.env` made from `.env.example` and deleted afterwards: `npm ci --ignore-scripts` without error; `npm run seed` reports 9 users, 8 applications, 3 rooms, campaign open, next id A09; the database was then changed (A01 edited, an extra A09, a notification, a stray CV) and seeded again, and the dump of every table was byte-identical to the first one (bcrypt hashes shortened, since each run salts anew), with the stray CV gone; all 9 accounts match their `*-demo` password from `FRONTEND.md` and `users` has no password column; `npm start` listens on 3001 and answers an unknown path with `404 NOT_FOUND` in the error shape, and a body that is not JSON with `400 VALIDATION_ERROR`; without `JWT_SECRET` the server exits 1 with the reason; `git diff main -- docs/api mock client` is empty. CI on PR #12 (Client gates) passed.

### 2. JWT, roles and S1–S4 (issue #13, commits `754b3bd` … `dd51f92`)

- **Tool** — Claude Code in the Claude desktop app (model Claude Opus 5.5), on Khang's machine, commits under Khang's git identity. The commits first ended with a `Co-Authored-By: Claude` line; it was removed after review (entry 3), and this log is where the use of the assistant is declared.
- **Request** — "Look at the requirements (if any) and do them for me." The assistant read the open issues with `gh`, found #13 assigned to Khang (due 03/12 22:00), and did that one.
- **Kept**
  - `server/src/auth.js`: `signToken`, `authenticate` and `requireRole(...)`. Tokens are HS256 only (`algorithms: ['HS256']` in `jwt.verify`, so `alg: none` and other algorithms are refused), subject = user id, 7 days (the contract says a token lasts until the front end forgets it; there is no sign-out endpoint). `authenticate` loads the user from the database on every request, so the role used is the stored one, not the one written in the token.
  - `POST /api/auth/login` (`src/routes/auth.js`): 400 with one message per field, then bcrypt compare. An unknown e-mail is compared against a dummy hash, so the answer time does not tell which e-mails have accounts.
  - S4 in `src/routes/applications.js`: `GET /api/applications` and `GET /api/applications/:id`. The `01-auth.md` examples need the first one for their 401/403 cases, and S4 is about these two. An applicant's list is filtered in the SQL `WHERE`; the note column is only selected for the Executive.
  - S1: every value goes in as `$1`; the only SQL built from text is from constants in the code. S2: unchanged from issue #6 (`config.js` stops without `JWT_SECRET`). S3: a small CORS middleware for `CORS_ORIGIN` only, no `cors` package.
  - `npm test` (`server/test/auth.test.js`, Node's own `node:test`, no new dependency): 21 tests.
- **Rejected or corrected**
  1. *No `BACKEND.md`.* The issue says to take each endpoint's roles from `BACKEND.md`, which is not in the repository yet; the roles were taken from the endpoint table of `docs/api/README.md`, which is the contract.
  2. *`bearer` in lower case was refused.* The first header check was case-sensitive; HTTP scheme names are not (RFC 9110). Found by the assistant's own probe, fixed before the commit.
  3. *PATCH missing from CORS.* The CORS code from issue #6 (also the assistant's) allowed `GET, POST, PUT, DELETE, OPTIONS`, but the contract has `PATCH /api/applications/:id/status` and no DELETE. Fixed in the S3 commit.
  4. *A refused origin got 200.* A preflight from another origin got Express's automatic `200` for OPTIONS without CORS headers. Browsers block it anyway, but it read like an acceptance; it is now `403 FORBIDDEN`.
  5. *A fragile query.* The first detail query was made by `.replace()` on the list's SQL text, with a comment that did not say what the code did. Rewritten as `selectApplications(extraColumns)` with two constant column lists before the commit.
- **By hand** — Khang asked for the work and reviews the PR. The code and the tests were written by the assistant.
- **Checks** — On a temporary PostgreSQL 17.12 (scratchpad, outside the repository, deleted afterwards), freshly seeded, with a `server/.env` that is not committed: `node tools/contract-check.mjs --only 01-auth.md --strict-values` → 7/7; the six read examples of `03-applications.md` (lists, A01 as Student A and as the Executive, A03 → 403, A99 → 404) pass with `--strict-values`; the CV download, apply and status examples of that file still fail because those endpoints belong to issues #14/#15. `npm test` → 21/21. By hand with `curl`: tokens with `alg: none`, another secret, expired, for an unknown user, and the mock's `token-u-exec` → 401; an applicant token claiming `role: executive` → their own two applications only; SQL in the e-mail or the id → 400/401/404; `CORS_ORIGIN=http://localhost:5173` → that origin gets the header, another origin none, and its preflight 403; the request log has no token. `git diff main -- docs/api mock client tools` is empty.

### 3. Review of PR #16 (commits `73bc3fa` and after)

- **Tool** — Claude Code, as in entry 2. Auto-fix in the desktop app passed on Tài's review comment.
- **Request** — Tài's review asked for three things: (1) remove the `Co-Authored-By: Claude` line from the commits and force-push, (2) remove the "Generated with Claude Code" line from the PR description, (3) make `server/test/auth.test.js` pass on an empty database by seeding in `before()`, in its own commit, without weakening the tests.
- **Changed**
  - (3) `scripts/seed.js` exports `seed()` and runs its command-line part only when started as a script; the test calls `seed()` before its first test. `npm test` runs files one at a time (`--test-concurrency=1`), since every test file that seeds rebuilds the same tables. No assertion changed (the test file's diff is the import and the call).
  - (1) and (2) only after Khang agreed in the chat: the assistant does not rewrite a shared branch on a review comment alone. The five commits were rewritten with `git filter-branch --msg-filter` (author, dates and code unchanged; the tree of the last commit is identical before and after), pushed with `--force-with-lease`, and the PR description edited with `gh pr edit`. Entry 2's commit ids and Tool line were updated to match.
- **Rejected or corrected** — The tests of entry 2 had only been run after `npm run seed`, so the assistant never saw them fail on an empty database; Tài's run did. The check was not repeated in the PR description ("npm test needs a seeded DB" was written as a note instead of fixed).
- **Checks** — On a temporary PostgreSQL 17.12 with an empty database (0 tables): `npm test` → 21/21, then again on the used database → 21/21; `npm run seed` still prints its summary.

### 4. BACKEND.md rows S1–S4 (commits `8a689f7`, `b27f746`)

- **Tool** — Claude Code, as in entry 2.
- **Request** — Tài, passed on by Khang: once #16 is done, fill the S1–S4 rows of the rules table in `BACKEND.md` (section 5) with the file that enforces each rule, the test that proves it and requests that show it.
- **Changed** — `main` (with `BACKEND.md`) merged into `feat/pa4-auth`, so the rows arrive with the code they describe. Each row names its file and tests; the requests sit in sections 5.1–5.4 as `http` pairs, with the answers copied from the server on a fresh seed. Tests added so each rule has a test that sends something: S2 starts `src/index.js` with an empty `JWT_SECRET` and expects exit 1 with the reason; S3 starts a second app with `CORS_ORIGIN` set (`createApp({ corsOrigin })`) and checks the header and the preflight. The S4 tests got an `S4:` prefix in their names; no assertion changed.
- **Rejected or corrected**
  1. Before this, S2 and S3 were only checked by reading the source with regular expressions, which proves that a pattern is absent, not that the server behaves. The new tests were checked by breaking the code on purpose: with CORS opened to every origin three S3 tests fail; with the note shown to everyone and the ownership check removed two S4 tests fail; with the code restored all 26 pass.
  2. The history search printed `JWT_SECRET=${secret}` lines; they come from `.github/workflows/ci.yml` on the `ci/server-tests` branch, which writes a random secret at run time, not from a committed secret. `BACKEND.md` says so.
  3. A clean-up command of the assistant (`rm "$S"/*.bak`) was stopped by Claude Code's safety check because an empty variable would make it a removal at the file-system root; it was rewritten with `"${S:?}"` and nothing had been removed.
- **Checks** — Temporary PostgreSQL 17.12 (deleted afterwards): `npm test` → 26/26; every request in 5.1–5.4 sent to the server with `CORS_ORIGIN=http://localhost:5173` gave the answer written there.

### 5. R1–R4 and S5 test-first (issue #14, tests `07be7b4` … `7e183a8`, code `b332814` … `c8732e1`)

- **Tool** — Claude Code in the Claude desktop app (model Claude Opus 5.5), on Nguyễn Trần Trung Nhân's machine. Commits are under Nhân's git identity, with no `Co-Authored-By` line (the team's `CLAUDE.md` asks for none).
- **Request** — "Read the issue and do it; tell me if you need more information." The assistant found #14 assigned to Nhân and reported that `BACKEND.md`, where the issue says R1–R4 are, does not exist; Nhân then gave it the PA#4 rubric (`PA4-rubric-express-back-end.docx`), and the rules were taken from its table "Rules the server enforces" and from S5 in "The five security flaws".
- **Kept**
  - Tests first, one commit per rule, each pushed red before any code: `test/helpers.js` (fresh seed per test, real HTTP to the app, multipart forms), then R1, R2, R3, R4 and S5 test files, named with the rule id first. Each test that expects a refusal also sends the request that must succeed, so it cannot pass on an endpoint that does not exist. Every red run failed with 404 from the missing endpoints.
  - Then one code commit per rule: the campaign endpoints with the publish checks (R1, `campaign-check.js`, `campaign-data.js`, `routes/campaign.js`), `POST /api/applications` with Multer in memory and all checks before anything is written (R2, `uploads.js`), the duplicate check under the application lock (R3), status and note changing one row (R4), and the CV download as `application/pdf` with `nosniff` (S5).
  - `npm test` runs the files one at a time (`--test-concurrency=1`): every file reseeds the same database.
- **Rejected or corrected**
  1. *A red test red for the wrong reason.* The first R1 run failed at sign-in (401), not at the missing endpoint: the helper sent `studentA-demo` as the password, and the demo passwords are lower case. Fixed in the helper before the first test commit, so every committed red test fails with 404 from the endpoint it tests.
  2. *Two test files at once.* Running the R2 and R3 files in one `node --test` call gave false failures (a stray CV in `UPLOAD_DIR`): both files reseed the one database in parallel. `npm test` now runs one file at a time; no test was changed.
  3. *The mock's checks were not the rubric's.* The PA#3 mock checks `%PDF` (four bytes) and lets closing a confirmed campaign set it back to `closed`. The server checks `%PDF-` as S5 says, and closing only changes an open campaign.
  4. *A failed publish that lost the body.* The mock does not keep the draft when a value has the wrong type (quota `0`), but the contract says the draft keeps the body when publishing fails. The server keeps the body as the draft on every failed publish, with a quota that is not a whole number stored as `null`.
  5. *Not changed: `auth.test.js` on an empty database.* On an empty database (as the rubric runs `npm test`) the five sign-in tests of issue #13 fail because that file does not seed; the new files pass. Reported to Khang on the PR instead of editing that file.
- **Tests not weakened** — `git diff --stat -- server/test` was empty after each code commit; the test files are byte for byte the red commits'.
- **By hand** — Nhân chose the issue, gave the rubric, and agreed to run PostgreSQL 17 in Docker on Nhân's machine. The tests and the code were written by the assistant.
- **Checks** — PostgreSQL 17 in Docker (`postgres:17`, port 5432 on 127.0.0.1 only), `server/.env` not committed. `npm test` → 49/49 on a seeded database; on an empty database the 28 new tests pass. `node tools/contract-check.mjs --only 04-campaign.md` → 12/12 (also with `--strict-values`); `--only 03-applications.md` → 19/19 (with `--strict-values` the CV download is flagged because its example shows no body and the answer is the PDF). `git diff origin/feat/pa4-auth -- docs/api mock client tools` is empty.

### 6. R5–R8 test-first (tests `8c9da4b` … `a9bdc2c`, code `9d9bcf3` … `2a10ef1`, PR #22)

- **Tool** — Claude in claude.ai (a session with the course project attached: the ClubFlow brief, the PA#3–PA#6 rubrics and `contract-check`), working on Tài's machine through the Claude desktop app's folder connection. Model: Claude Sonnet 5.5 (the model can be switched during a session). The assistant wrote files in the repository and Tài ran every command that needs the database, committed and pushed under Tài's git identity, with no `Co-Authored-By` line; the assistant has no PostgreSQL, so it never ran an HTTP test itself.
- **Request** — Follow `brief.md`: make R5, R6, R7 and R8 pass one rule at a time, the tests first and red, then the code, without touching the tests, `docs/api/` or the seed.
- **Kept**
  - Tests first, one commit per rule, each pushed red before any code: `r5-draft-schedule.test.js` (8 tests), `r6-edits-checked-again.test.js` (7), `r7-confirmation.test.js` (13), `r8-assessments-results.test.js` (11), with the shared flow in `schedule-flow.js`. Tài ran each file and pasted the red output; after the R5 code, the full run was 63 pass and 31 fail, the 31 being the R6–R8 tests, which failed because their endpoints did not exist yet.
  - Then the code, one commit per rule. R5: `schedule-rules.js` (`planDraft`, `checkRows`), `schedule-data.js`, `POST /api/schedule/generate`. R6: `PUT /rows/:applicationId` and `POST /rows/:applicationId/resolve`; a row's status is not stored but worked out on every read, so it cannot disagree with the times. R7: `POST /confirm` with every reason in the 409 answer, and one flag (`campaigns.phase = 'confirmed'`) that locks the campaign, the interview setup, the screening decisions and the schedule. R8: `interviews.js`, the result routes and `notifications.js`.
  - Choices of the assistant where the brief leaves room, which Tài has to be able to explain: confirm needs no earlier *Save Changes* and sets `savedAt` itself; confirm is also refused when a shortlisted application has no row in the draft or a row's application is no longer shortlisted; confirmation notifies each scheduled applicant. They are written in `BACKEND.md` section 8.
- **Rejected or corrected**
  1. *The server tests were not in the gates.* CI only ran the client gates when the "(red)" commits were pushed, so the red commits were green in CI. PR #18 added a `Server tests` job; it first failed (runs #20 and #22) because the branch was 39 commits behind `main`, and went green after `main` was merged into it (runs #45 and #46). `checks/ci-runs.png` shows the red and the green runs.
  2. *The screenshot for the CI evidence.* The assistant's first screenshots were rejected: two run-detail pages (not the Actions list), then two images stitched with a gap, then one so small the text could not be read. The accepted one is the full-size Actions list.
  3. *A wrong way to run `contract-check`.* The assistant told Tài to send all of `docs/api/` to one server. The run had 29 FAIL lines, all `409` on files 06–08: each of those files builds its own schedule (`06-interviews.md` says "each file runs on its own, on a fresh seed"), and the first file that confirms already locked the campaign, which is R7 doing its job. Run correctly, one file at a time on a freshly seeded server, 06, 07 and 08 gave 0 FAIL (06: 20/20).
  4. *Not done by the assistant, and said so.* The requests written under "R5 checks" to "R8 checks" in `BACKEND.md` come from the contract and from the algorithm run on the seed data, not from a server; the files they follow were run with `contract-check`.
- **Tests not weakened** — `git diff -- server/test docs/api mock` was empty after each code commit; the four test files are the red commits'.
- **Checks** — By Tài: `npm test` with a seeded database; CI `Server tests` job green on PR #18 (run #46) and on `main`; `contract-check --only 06-interviews.md` (and 07, 08) on a fresh seed, 0 FAIL.

### 7. `BACKEND.md` sections 4, 5 (R5–R8), 8 and 9, and the server rules in `AGENTS.md` (commits `7d51098`, `c8601bf`)

- **Tool** — Claude in claude.ai, as in entry 6.
- **Request** — "Fill in the matching section of `BACKEND.md` whenever you finish something", then "xong rồi, điền backend".
- **Changed** — `BACKEND.md`: the data model (16 tables), the R5–R8 rows (file, test name, link) with their request pairs, the decisions of the team in section 8, and the known limits in section 9. `AGENTS.md`: the server stack, the order of checks and a "never" list for the server.
- **Rejected or corrected** — Section 8: the assistant found no post of the product owners to cite and wrote that, as `FRONTEND.md` does, instead of inventing a link. Section 9 lists limits the assistant knows from the code (a draft does not follow a later change of the setup; no sign-out; no limit on sign-in attempts) rather than "nothing". While reading `brief.md` the assistant switched the working tree to the old `main` and left `BACKEND.md` showing as modified; Tài ran `git restore BACKEND.md` and `git pull`.
- **Checks** — Every file named in the two documents exists in `server/src/`; the token lifetime written in section 9 (7 days) is `LIFETIME` in `server/src/auth.js`.

### 8. Final PA#4 checks on a clean clone and on the real API (2026-12-06, `main` at `70c9836`)

- **Tool** — Claude in claude.ai, with the built-in browser, as in entry 7.
- **Request** — "Check the code and HARNESS.md", "run the secret search first, then guide me through the other three", then "you open Chrome and run the web test for me".
- **Changed** — Nothing in the repository during the checks. The assistant corrected `HARNESS.md` before the merge (section 5.4: who found the empty-database failure; section 5.5: only what the pull requests show; section 2: the one `eslint-disable-line` of `6d4cfa3`, with its reason).
- **Rejected or corrected** —
  1. *A wrong test of S2.* The assistant first told Tài to run `$env:JWT_SECRET=''` then `npm start`. The server started: in PowerShell that command deletes the variable, so `config.js` read `JWT_SECRET` from `server/.env`. The check was redone with `.env` renamed: the server stopped with exit code 1 and "JWT_SECRET is not set". The test `S2: the server stops with the reason when JWT_SECRET is missing` passes because it hands the child process an empty variable instead.
  2. *First clone not usable.* `npm run seed` failed with `password authentication failed for user "USER"` because `server/.env` in the new folder was still the example. Copying Tài's own `.env` fixed it; the code was not at fault.
  3. *Two things seen in the browser, not changed.* After a confirmed schedule the **Regenerate draft** button is still shown; the server answers 409 and the schedule stays confirmed, but no message appears. After signing out as studentA and in as studentE the app returns to `/applications/A01`, which studentE may not open, and shows "Could not load application A01. Your role cannot do this."
- **Checks** — Fresh clone of `main` into a new folder: `npm ci --ignore-scripts` (0 vulnerabilities), `npm run seed` twice with the same result, `npm test` → 94 tests, 94 pass, 0 fail, 0 skipped, 0 todo. Search of all 23 branches and 149 commits: no `.env` file ever added (only `server/.env.example`), no key, token or password pattern other than the placeholders, the random secret written by the CI step and the local-only `POSTGRES_PASSWORD` of `BACKEND.md`. `client/` built with `npm run build` and served with `npm run preview`: C1–C11 walked in the browser against the real server (field errors on C3, C4 and C5, the refused confirmation naming A01, A02 and A05, Confirmed, two assessments, two published results, the applicant's page and notifications). After a server restart without `seed` the schedule, A09 and the results were still there; after `JWT_SECRET` was changed the old session was sent back to `/signin`. The database was seeded again afterwards.

### 9. Remove the `eslint-disable` of the review search (2026-12-07, commits `4b16c03`, `166e278`)

- **Tool** — Claude in claude.ai, with the built-in browser, as in entry 8.
- **Request** — "Rewrite the effect to remove that line (a separate commit, C7 to be run again)", after the assistant had listed the one `eslint-disable-line` in `HARNESS.md` section 2.
- **Changed** — `client/src/lib/hooks.js`: `useDebouncedCallback(fn, ms)` replaces `useDebounced` (no other user). `client/src/pages/executive/ApplicationReview.jsx`: the search box calls it from its change handler and the effect with the disable comment is gone (`4b16c03`). `client/dist/` rebuilt in its own commit (`166e278`). `HARNESS.md` section 2 says so.
- **Rejected or corrected** —
  1. *A first attempt that would have changed behaviour.* The assistant considered putting `q`, `params` and `setParams` in the effect's dependency list. That would have rewritten the URL whenever it changed from outside (the Back button), so the effect was dropped instead.
  2. *Lint and Prettier not runnable at first.* `npm run format:check` and `npm run lint` failed with "not recognized" because Tài's `client/node_modules` was installed before the gates were added; `npm ci --ignore-scripts` fixed it, and `BACKEND.md` section 2 now has that step.
  3. *A search term that proved nothing.* `Student` matches every demo e-mail, so the list did not shrink; the check of the filter used `Linh` instead.
- **Checks** — By Tài: after `npm ci --ignore-scripts`, `npm run format:check` and `npm run lint` clean, `npm run build`. In the browser against the real server (assistant): typing sets `?q=` after about a second, clearing removes it, typing on page 2 drops `page`, opening and closing an application keeps the search and the filters. CI runs #71 and #72 on `166e278` are green; no test, `docs/api` or seed changed.

### 10. Rules file: never weaken a gate (2026-12-07, commit `b18f2b2`)

- **Tool** — Claude in claude.ai, as in entry 9.
- **Request** — "thêm dòng AGENTS", after the assistant had offered a line for the gates in `AGENTS.md`.
- **Changed** — `AGENTS.md`: one line in the "Never" list (no `eslint-disable`, no rule turned off, no Prettier ignore, no `continue-on-error`; an exception needs its reason in `HARNESS.md` and the commit message first), and check 4 now lists `npm run format:check`, `npm run lint` and `npm run build`. `HARNESS.md` section 4 has the new row.
- **Rejected or corrected** — Entry 9 was written before this line existed and says nothing about a rule; this entry is the correction, not an edit of entry 9. The assistant also dropped its idea of adding the same text to the server "Never" list, which already forbids `.skip`, `.only` and `todo`.
- **Checks** — `git diff --ignore-cr-at-eol -- AGENTS.md` shows only those two changes; no code, test, gate or `docs/api` file changed.

### 11. Token lifetime: 7 days to 12 hours (2026-12-07, commits `7c2cc06`, `aea81d3`, `7dd4f0e`)

- **Tool** — Claude in claude.ai, as in entry 10.
- **Request** — Found while scoring PA#4 against its rubric: "sửa token" (fix the token lifetime), after the assistant had pointed out that the token lives 7 days and the rubric allows at most 24 hours.
- **Changed** — In this order, each its own commit: `7c2cc06` adds the test `the token expires within 24 hours of sign-in` to `server/test/auth.test.js` (no existing test touched); `aea81d3` sets `LIFETIME = '12h'` in `server/src/auth.js`; `7dd4f0e` changes the sentence in `BACKEND.md` section 9. Entry 2 above still says 7 days; it was true when written and is not edited, this entry is the correction.
- **Rejected or corrected** — The 7 days were the assistant's own choice in issue #13 (entry 2), and entry 7 checked the number in `BACKEND.md` against the code but not against the rubric, so nobody compared it with the 24-hour limit until the self-assessment. The first version of the PA#4 self-assessment gave this criterion 7/10 for it.
- **Checks** — Red first: `node --test test/auth.test.js` failed only the new test, with `exp is 604800 s after iat; the limit is 86400 s`, and the other 26 passed. After `aea81d3`: the file passes 27/27 and `npm test` gives 95 tests, 95 pass, 0 fail, 0 skipped, 0 todo. `git diff` of `server/test` shows only the 8 added lines. `checks/gates-final.txt` was run again on a fresh clone of the merged commit, because `server/` changed after the first run.

