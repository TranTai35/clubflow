# ClubFlow PA#2 Prototype

## 1. Team

| Full name | Student ID |
| --- | --- |
| Trần Phước Tài | 24127119 |
| Nguyễn Đặng Hoàng Khang | 24127410 |
| Nguyễn Trần Trung Nhân | 24127476 |

## 2. How to open the prototype

Open `index.html` from the repository folder in a modern browser. Keep the HTML files, `styles.css`, and the `attachments/` folder together. The prototype runs offline without a build step, external assets, or a server. The three pages use static HTML and plain CSS. JavaScript can be disabled when viewing and testing them.

## 3. Screens and navigation

| File | ClubFlow brief screen | What the user does | Links and destinations |
| --- | --- | --- | --- |
| `index.html` | Create Recruitment Campaign | Read or edit the sample campaign, two positions, application period, and interview slots. Open the draft or preview panels and try the sample publish flow. | **Publish Campaign** submits the form to `review.html` after the required fields pass validation. **Applications** also opens `review.html`. The ClubFlow logo links to `index.html`. The skip link jumps to the main content. |
| `review.html` | Application Review | Compare application and applicant totals, filter by position and screening status, and open a record to inspect its attached sample PDF CV, statement of purpose, and internal note field. Preview the shortlist and reject actions. | **View Application** jumps to that record on the same page. **Back to Application List** returns to the list. **Open Attached CV (PDF)** opens a local file in `attachments/`. **Back to Campaign Setup** and the ClubFlow logo open `index.html`. **Continue to Interview Scheduling** opens `schedule.html`. The skip link jumps to the main content. |
| `schedule.html` | Interview Scheduling | Inspect the draft, identify an applicant overlap and an unassigned record, preview edits and confirmation, and download the draft CSV. | **Back to Application Review** opens `review.html`. The ClubFlow logo opens `index.html`. **View Sample Draft** opens the draft section through a form submission. **View a Resolved Schedule Example** and **Preview Resolved Draft** open the resolved example on the same page. **Export Draft CSV** downloads the embedded sample timetable. The skip link jumps to the main content. |

## 4. Design choices

- The pages share the same campaign, cream and green palette, header, step indicator, and numbered panels. The active step is identified in text and through `aria-current="step"`.
- The review screen uses a record list and a separate detail panel. On narrower screens the detail panel sits below the list, leaving the records readable when a user opens an application. The sample distinguishes five applications from four unique applicants because one student applied for two positions.
- The scheduling screen uses cards with visible labels for time, interviewer, and room. The draft includes the three shortlisted applications from the review screen. CF-101 and CF-104 overlap from 09:00 to 09:20 for the same student. CF-103 is unassigned. The separate resolved example illustrates how the draft can progress to confirmation.
- The UI uses English text while preserving accents in Vietnamese names. The campaign closes on 20 Nov 2026 and the interview day is 23 Nov 2026. Times are in UTC+7.

## 5. Prototype behavior and remaining integration

| Screen | Working behavior | Simulated or deferred behavior |
| --- | --- | --- |
| Create Recruitment Campaign | Native form controls, required-field checks, preview panels, and navigation to applications. | Saving and publishing use the prototype workflow. The preview shows sample values, changes are not persisted, and edited dates are not compared with each other automatically. |
| Application Review | Position and status filters use CSS. Internal links open the selected record, and the CV disclosure provides a short preview and a linked local sample PDF. | Search is a placeholder. Notes and screening decisions are not saved or applied. |
| Interview Scheduling | The draft displays sample assignments, conflict reasons, status counts, and a downloadable CSV. The current draft's confirmation button is disabled. | Generation, editing, saving, and confirmation are demonstrated with fixed sample data. The resolved scenario is separate from the current draft and does not update application records. |

Persistent campaign, application, and schedule storage, account access, and the applicant-facing and interviewer-facing workflows are outside this prototype.

## 6. CSS and responsive layout

- Shared stylesheet `styles.css`. The spacing scale is 4, 8, 12, 16, 24, and 32 px at a 16 px root size, represented by `--s1` through `--s6`.
- The default layout stacks panels and fields for narrow screens. At 768 px (`48rem`), compatible form fields and scheduling cards can use two columns. At 1024 px (`64rem`), the main workspace can split into two panels, and schedule cards can use three columns.
- The target verification widths are 360, 768, and 1280 px. Browser captures and validator results are recorded separately in `screenshots/` and `checks/`.
