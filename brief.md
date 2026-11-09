# ClubFlow PA#2 Assistant Brief

These are the prompts sent for the prototype, in order. Vietnamese prompts are quoted as sent, with English translations underneath for reference.

## 1. Create Recruitment Campaign

```text
Read AGENTS.md, the ClubFlow project brief, and the PA#2 rubric.
Build only the Create Recruitment Campaign screen in index.html, with
shared styles in styles.css. Use static HTML and plain CSS. Do not
add dependencies or JavaScript.

Use realistic Vietnamese sample content. Show campaign name, host club,
description, opening and closing dates, and application instructions.
Include a department and position section with quota, job description,
and requirements. Show Save as Draft, Preview Campaign, and Publish
Campaign. Include an Applications link to review.html. That page will
be built separately, so do not create it in this task.

Use mobile-first CSS and a shared spacing scale of 4, 8, 12, 16, 24,
and 32 px. Avoid fixed widths that cause overflow. Use semantic
landmarks, one h1, visible labels for inputs, buttons for actions,
and relative links for navigation. Use body text of at least 16 px
and standalone controls at least 44 px tall on mobile.

Check that the layout works at 360, 768, and 1280 px with JavaScript
disabled. Tell me what you actually verified and what I still need
to check in the W3C validator and the browser Accessibility pane.
```

The message also supplied the text of the project rules under `agent.md`. The repository's rules file is `AGENTS.md`.

## 2. Align campaign fields with the business specification

```text
đây là đặc tả của clubflow
```

English translation — “Here is the ClubFlow specification.” The message attached the business specification. The preceding comparison identified missing opening and closing times and a missing interview-slot section. The next request was:

```text
tạo lại 2 mục đó đi
```

English translation — “Update those two items.”

## 3. Document the shared visual style

```text
với cái web index này, thì bạn có thể tạo ra 1 file kiểu yêu cầu những gì mà phong cách giao diện này làm, để khi tui tạo trang khác thì cùng phong cách giao diện với file index vừa rtạo
```

English translation — “Can you make a file that describes the visual requirements of this index page so the other pages can use the same style?”

## 4. Application Review

```text
Read AGENTS.md, DESIGN_GUIDE.md, index.html, styles.css, the ClubFlow
business specification, and the PA#2 rubric.

Build review.html, the Application Review screen, with static HTML
and the shared styles.css. Match index.html's header, typography,
spacing, panels, and buttons. Mark step 02 as current. Do not add
JavaScript or dependencies.

Use the same campaign as index.html. Show separate totals for
applications and unique applicants, and include one applicant who
applied to two different positions. Show search and filters by
position and status. Each application should show the applicant,
position, submission time, and CV-screening status. The details
should show student information, CV, SOP, internal notes, and
Shortlist and Reject controls. Clearly label any simulated behavior.

Keep the list and details readable at every width. On mobile, place
details below the list so they do not cover it. Use visible form
labels, text status labels, and relative links to index.html and
schedule.html. Do not build schedule.html in this task.

Check the page at 360, 768, and 1280 px with JavaScript disabled.
Report what you actually verified and what still needs checking.
```

## 5. Switch the prototype interface to English

```text
tui muốn đổi ngôn ngữ trong web thành tiếng anh không làm bằng tiếng việt nữa, bạn đọc file zip rồi đổi ngôn ngữ dùm tui
```

English translation — “I want the website in English instead of Vietnamese. Please read the ZIP and change the website language.”

## 6. Interview Scheduling

```text
rồi bạn làm trang tiếp theo đi
```

English translation — “Go ahead and build the next page.”

The preceding exchange established that the next page was `schedule.html`. It would use the shared stylesheet and English interface, carry over shortlisted applications CF-101, CF-103, and CF-104, and use the campaign's interview date of 23 Nov 2026. It also identified the pending review record and the shared applicant in CF-101 and CF-104.
