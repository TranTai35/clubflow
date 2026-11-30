# ClubFlow PA#3 — front end

## 1. Team

| Full name | Student ID |
| --- | --- |
| Trần Phước Tài | 24127119 |
| Nguyễn Đặng Hoàng Khang | 24127410 |
| Nguyễn Trần Trung Nhân | 24127476 |

## 2. How to run it

You need Node 20 or newer.

```sh
# terminal 1 — the mock API on http://localhost:3001 (no npm install)
node mock/server.mjs
# other modes: MOCK_MODE=slow | error | empty  (PowerShell: $env:MOCK_MODE="slow"; node mock/server.mjs)

# terminal 2 — the React app
cd client
npm ci
npm run dev            # http://localhost:5173

# the build that is marked
npm run build          # writes client/dist/
npx vite preview       # http://localhost:4173, /api forwarded to :3001
```

On Windows PowerShell, if `npm` is blocked by the execution policy, call `npm.cmd` and `npx.cmd`.

The contract examples are checked with the course tool against a freshly started mock:

```sh
node mock/server.mjs                 # restart it before every run
node tools/contract-check.mjs        # 88/88 examples answered as written
```

## 3. Demo accounts

All accounts are created in advance (no self-registration). The *Name in
examples* column is the name used as `{{token:<name>}}` in `docs/api/`.

| Name in examples | Role | E-mail | Password | Notes |
| --- | --- | --- | --- | --- |
| `exec` | Executive | `exec@clubflow.test` | `exec-demo` | Lê Minh Anh, recruitment lead of SAB |
| `studentA` | Applicant | `studenta@clubflow.test` | `studenta-demo` | Student A — applications A01 (Nội dung / Content) and A02 (Truyền thông / Communications) |
| `studentB` | Applicant | `studentb@clubflow.test` | `studentb-demo` | Lê Thu Hà — A03, A08 |
| `studentC` | Applicant | `studentc@clubflow.test` | `studentc-demo` | Phạm Quốc Bảo — A04 |
| `studentD` | Applicant | `studentd@clubflow.test` | `studentd-demo` | Đỗ Đức Thắng — A05 |
| `studentE` | Applicant | `studente@clubflow.test` | `studente-demo` | Vũ Mai Linh — A06, A07 |
| `int-content` | Interviewer | `int-content@clubflow.test` | `int-content-demo` | Trần Minh Khoa — interviews for Nội dung (Content) |
| `int-comms` | Interviewer | `int-comms@clubflow.test` | `int-comms-demo` | Võ Thanh Tâm — interviews for Truyền thông (Communications) |
| `int-events` | Interviewer | `int-events@clubflow.test` | `int-events-demo` | Ngô Hải Yến — interviews for Tổ chức sự kiện (Event Operations) |

No person is both an applicant and an interviewer.

## 4. Routes

`BrowserRouter`: the paths are what the browser shows. Every path below opens
directly and after a reload. A signed-out user who opens a protected path goes to
`/signin` and comes back after signing in; another role sees *Không dành cho vai trò của bạn*
(not for your role). Any other path shows *Không tìm thấy trang* (page not found).

| Path | Role | Steps | Endpoints it calls |
| --- | --- | --- | --- |
| `/` | everyone | C1 | `GET /api/campaign` |
| `/signin` | everyone | C2 | `POST /api/auth/login` |
| `/apply/pos-content` (also `pos-comms`, `pos-events`) | applicant | C5 | `GET /api/campaign`, `GET /api/campaign/slots`, `POST /api/applications` |
| `/my-applications` | applicant | C6, C11 | `GET /api/applications` |
| `/applications/A01` (as `studentA`; also `A02`) | applicant | C5, C6, C11 | `GET /api/applications/:id`, `GET /api/applications/:id/cv` |
| `/notifications` | applicant | C11 | `GET /api/notifications`, `POST /api/notifications/:id/read`. Empty until C9 (interview notices) and C11 (results): it then says *Chưa có thông báo nào* (no notifications yet) |
| *(menu of every applicant page)* | applicant | C11 | `GET /api/notifications` once per sign-in, for the unread count |
| `/executive` | executive | overview | `GET /api/campaign/draft` |
| `/executive/campaign` | executive | C3 (and closing applications for C9) | `GET /api/campaign/draft`, `PUT /api/campaign/draft`, `POST /api/campaign/publish`, `POST /api/campaign/close` |
| `/executive/setup` | executive | C4 | `GET /api/interview-setup`, `GET /api/rooms`, `GET /api/campaign`, `PUT /api/interview-setup` |
| `/executive/applications` | executive | C7 | `GET /api/applications` |
| `/executive/applications?open=A01` | executive | C7 (drawer) | as above, plus `GET /api/applications/:id`, `GET /api/applications/:id/cv`, `PUT /api/applications/:id/note`, `PATCH /api/applications/:id/status` |
| `/executive/schedule` | executive | C8, C9 | `GET /api/schedule`, `GET /api/interview-setup`, `GET /api/rooms`, `GET /api/campaign/draft`, `POST /api/schedule/generate`, `PUT /api/schedule/rows/:applicationId`, `POST /api/schedule/rows/:applicationId/resolve`, `POST /api/schedule/save`, `POST /api/schedule/confirm`, `POST /api/campaign/close`. On a fresh mock it shows *Chưa có lịch nháp* (no draft yet) |
| `/executive/results` | executive | C11 — after C9 | `GET /api/interviews`, `PUT /api/applications/:id/result`, `POST /api/applications/:id/result/publish`. Before C9 it says *Chưa có buổi phỏng vấn nào* (no interviews yet) |
| `/interviewer` | interviewer | C10 — after C9 | `GET /api/interviews`. Before C9 it says *Bạn chưa được giao buổi phỏng vấn nào* (none assigned yet) |
| `/interviewer/interviews/A01` (as `int-content`; `A02` as `int-comms`) | interviewer | C10 — after C9 | `GET /api/interviews/:applicationId`, `GET /api/applications/:id/cv`, `POST /api/interviews/:applicationId/assessment`. Before C9 it says *Chưa có buổi phỏng vấn nào cho A01* (no interview for A01 yet) |

### Walking C1–C11 on a fresh mock

The screens are in Vietnamese (prompt 3 in `brief.md`); the brief's button names are given in brackets.

1. Signed out, open `/`, press **Ứng tuyển Nội dung** (Apply for Content) → sign in (**Đăng nhập**) as `studentA` → the form opens
   (C1, C2).
2. Fill the form for Nội dung (Content) and press **Nộp hồ sơ** (Submit) → the existing application **A01** opens (same
   position). Apply for another position as `studentE` (e.g. Truyền thông) → a new application **A09** (C5).
3. As `exec`: **Chiến dịch** → edit rows (**Thêm vị trí**, **Xoá vị trí**), **Lưu nháp** (Save as Draft),
   **Xem trước chiến dịch** (Preview Campaign), **Công bố chiến dịch** (Publish Campaign); a closing date before the
   opening date is refused on the field (C3). **Thiết lập phỏng vấn** → **Lưu thiết lập** (C4).
4. **Duyệt hồ sơ** → **Xem** A01 → note (**Lưu ghi chú**), **Cho đạt vòng hồ sơ** (Shortlist Candidate); same for
   A02; **Loại hồ sơ** (Reject) A09; **Đóng** (close) the drawer: the filters stay (C7). **Tiếp tục xếp lịch phỏng
   vấn** (Continue to Interview Scheduling).
5. **Tạo lịch nháp** (Generate; 09/12/2026, 09:00–11:00, 20 minutes): A01 and A02 are **Xung đột** (Conflict, same
   student), A05 is **Chưa xếp** (Unassigned, no room free). **Duyệt & chốt lịch** (Approve & Confirm Schedule) is
   refused and names A01, A02, A05 and the open applications. **Giải quyết** (Resolve) A02, **+ Xếp lịch**
   (+ Assign Slot) A05 (09:00, Phòng B), **Lưu thay đổi** (Save Changes), **Đóng nhận hồ sơ** (Close applications),
   **Duyệt & chốt lịch** → **Đã chốt** (Confirmed), read-only. **Sửa** (Edit) and **Xuất bảng lịch** (Export) are on
   the same screen (C8, C9).
6. As `int-content`: **Mở buổi phỏng vấn A01** → CV, **Nộp đánh giá** (Submit assessment) (C10).
7. As `exec`: **Kết quả** → **Đạt** (Pass) for A01, **Không đạt** (Fail) for A02, **Ghi nhận kết quả** (Record),
   **Công bố kết quả** (Publish) (C11).
8. As `studentA`: **Hồ sơ của tôi** shows both interviews at different times and both results; **Thông báo**
   (Notifications) lists them (C11).

The text that comes from the API (campaign content, statements, room names, schedule reasons, notification and
error messages) is Vietnamese too since prompt 4: the contract changed first (a line in each file's `## Changes`),
then `mock/data/` and `mock/server.mjs`. The sample positions are Nội dung (Content), Truyền thông (Communications)
and Tổ chức sự kiện (Event Operations).

## 5. Product owner decisions

We did not find posts of the product owners under *ClubFlow — questions for the
product owners* that answer the points below, so we have no link to cite. These
are the team's own decisions where the brief leaves room; each is visible in the
contract or the screens and can change if a product-owner post says otherwise.

| Decision | Where |
| --- | --- |
| After a rejection at CV screening the applicant sees *Không đạt vòng hồ sơ. Các hồ sơ khác của bạn không bị ảnh hưởng.* (did not pass CV screening; your other applications are not affected) and no interview or result step for it. A failed final result reads *Chưa được chọn cho vị trí này.* (not selected for this position) | `client/src/pages/applicant/statusText.js` |
| Applications close when the Executive presses **Đóng nhận hồ sơ** (Close applications) (the closing date is shown to students but the mock has no clock). Confirmation needs the campaign closed. | `docs/api/04-campaign.md`, `docs/api/05-schedule.md` |
| The campaign has a published version (what students see) and a draft (what the Executive edits); Publish Campaign checks the draft and replaces the published version. A position that has applications cannot be removed. | `docs/api/04-campaign.md` |
| The generator places each application on its own (first free time, interviewer and room), then checks the whole draft for applicant, interviewer and room overlaps; Resolve moves a conflicting row to the first time that overlaps nothing. | `docs/api/05-schedule.md` |
| The Executive may change a screening decision until the schedule is confirmed. | `docs/api/03-applications.md` |
| A result is recorded first, then published per application; publishing creates an in-app notification. Confirmation also notifies each applicant of their interview. | `docs/api/07-results.md`, `docs/api/08-notifications.md` |
| The hours applicants choose from (the club's slots) are fixed in `mock/data/campaign.json` for PA#3. | `docs/api/04-campaign.md` |

## 6. Libraries

| Library | Why |
| --- | --- |
| `react`, `react-dom` | the UI |
| `react-router-dom` | the router required by the rubric (`BrowserRouter`, nested layout routes for the roles, `useSearchParams` for the review filters) |
| `vite`, `@vitejs/plugin-react` | dev server, the `/api` proxy for dev and preview, the build in `client/dist/` |

No CSS framework (plain CSS in `client/src/styles.css`, bundled by Vite) and no
form library (small field components and checks in `client/src/lib/validate.js`
that mirror the contract). The mock uses only Node's built-in modules.

## 7. Not done

- The club's applicant time slots cannot be edited on a screen; they come from `mock/data/campaign.json`.
- The mock does not store uploaded CVs: every CV opens the same sample PDF (the rubric allows it).
- *Preview Campaign* is a panel on the campaign screen, not a route of its own.
- No product-owner post is cited (section 5).
- The W3C checker could not be run by the assistant (no network in its sandbox); the team runs it on the rendered
  HTML of the main screens before handing in. The assistant checked the rendered pages for duplicate ids, broken
  ARIA references, nesting and label problems instead.
