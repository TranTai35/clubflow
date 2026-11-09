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

## Final verification to record

Add the results for all three pages at 360, 768, and 1280 px with JavaScript disabled, the final W3C results, and the keyboard and accessibility checks. Record the specific fix or decision if a check finds a problem. Add screenshot paths and commit IDs once they exist.
