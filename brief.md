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

## 7. Maintain the documentation and start final checks

```text
từ giờ mỗi lần tui hỏi gì, thì bạn điều cập nhật lại ai-log với brief mới cho tui, giờ thì tui đã thêm 3 file và commit rồi thì giờ tui nên làm gì
```

English translation — “From now on, whenever I ask something, update the AI log and brief for me. I have added and committed the three files. What should I do next?”

## 8. Report the 360 px browser check

```text
3 trang với 360px đều không có lỗi
```

English translation — “All three pages have no issues at 360 px.” The message included 13 sectional screenshots of the three pages.

## 9. Confirm the viewport sizes

```text
768x800 với 1280x800 đúng không
```

English translation — “Are 768 × 800 and 1280 × 800 correct?”

## 10. Report the 768 px and 1280 px browser checks

```text
768 với 1280 đều bình thường và không bị tràn
```

English translation — “Both 768 and 1280 look normal and have no overflow.” The message included 12 sectional screenshots of the three pages.

## 11. Provide the HTML validation evidence

```text
3 ảnh check đây, và tui đã lưu các ảnh vào screenshot rồi
```

English translation — “Here are the three validation screenshots, and I have saved the images in the screenshot folder.” The message attached `index.png`, `review.png`, and `schedule.png` from the Nu HTML Checker.

## 12. Supply the evidence and Git status

The student supplied terminal output from the three requested repository commands.

```powershell
Get-ChildItem screenshots, checks -Name
git log --oneline -15
git status --short
```

The output identified the validator screenshots, the sectional responsive images, the rules and page commits, and the files still to be staged. The assistant used this evidence to draft the self-assessment.

## 13. Clarify the screenshot deliverable

```text
nếu dùng 25 ảnh được không
```

English translation — “Can I use the 25 images?”

## 14. Locate the full-page capture command

```text
nhấn ở đâu
```

English translation — “Where do I click?” The message included a screenshot of the open Chrome DevTools menu.

## 15. Review the full-page captures and prioritize final checks

```text
tui đã làm thành các ảnh toàn trang, tui nên làm gì để hoàn thiện cho điểm cao hơn
```

English translation — “I have taken full-page screenshots. What else should I do to improve the submission and get a higher score?” The message included all nine full-page screenshots.

## 16. Report the final responsive and form-field checks

```text
tui đã kiểm tra phần responsive kết quả nhận được như bạn nói, còn phần accesibility các ô  nhập đều ổn
```

English translation — “I ran the responsive checks and got the results you described. The form inputs were also fine in the accessibility check.”

## 17. Provide the final test-evidence commit

The student supplied the terminal output of these commands.

```powershell
git add screenshots/ checks/
git diff --cached --stat
git commit -m "test: record responsive and HTML validation evidence"
git log -1 --oneline
```

The output shows that commit `d8b57de` added all nine responsive captures and all three HTML validation screenshots. This evidence was used to finalize the Git-history row.

## 18. Improve the three linked screens criterion

The student asked how to improve the three linked screens criterion from 16/20 and requested help with the implementation. Their message was:

```text
hiện tại thì tui thấy điểm phần

| # | Criterion                                                  | Points claimed | Evidence and rationale |
| - | ---------------------------------------------------------- | -------------: | ---------------------- |
| 1 | Three linked screens that trace back to the ClubFlow brief |                |                        |

chỉ có 16/20 tui muốn có thể lên được 20/20, bạn hãy giúp tui, và cho biết tui cần làm gì
```

English translation — “I see that the three linked screens criterion is only 16/20. I want to reach 20/20. Please help and tell me what to do.”

## 19. Report upgraded test results and prepare the commit

```text
tui đã test phần 1, và tui đã làm lại và chụp lại phần 2, phần 1 đã ổn, giờ thì còn phần 3 commit nữa,
```

English translation — “I tested step 1 and it worked. I redid step 2 and took new screenshots. I still need to do step 3, the commit.” The message included nine refreshed full-page screenshots and three validator screenshots.

## 20. Supply the upgraded workflow commit

The terminal output reported `f0ad3b8` for the upgraded workflow and evidence. The student asked:

```text
mà hình như chưa commit 3 file ailog, brief, selff report
```

English translation — “It looks like I have not committed the three files AI log, brief, and self-assessment report.”

## 21. Request a final submission ZIP audit

```text
đã sửa đungs `validator-schedule.png`   rồi,
bạn kiểm tra lại file đúng chưa
```

English translation — “I fixed `validator-schedule.png`. Please check whether the submission file is correct.” The message included the final submission ZIP for inspection.
