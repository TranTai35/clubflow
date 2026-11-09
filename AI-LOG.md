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
