# ClubFlow · Quy chuẩn giao diện PA#2

Dùng tài liệu này khi xây dựng `review.html` và `schedule.html`. Lấy `index.html` làm mẫu về nhận diện và cấu trúc chung, lấy `styles.css` làm nguồn cho màu, chữ, khoảng cách và component. Yêu cầu nghiệp vụ của từng màn nằm trong đặc tả ClubFlow và rubric PA#2.

Viết nội dung hiển thị, nhãn biểu mẫu và nhãn trợ năng bằng tiếng Anh. Giữ nguyên dấu trong tên riêng tiếng Việt.

## 1. Nhận diện

Giao diện dành cho ban tuyển dụng. Dùng nền kem, thẻ nền sáng viền mảnh, chữ xanh đậm và một điểm nhấn xanh ở thao tác chính. Tiêu đề lớn dùng Georgia, còn nội dung, nhãn, nút và bảng dùng font hệ thống.

| Token trong `styles.css` | Giá trị | Dùng cho |
|---|---|---|
| `--paper` | `#f7f6ef` | Nền trang |
| `--surface` | `#fffefa` | Header, thẻ nội dung, nút phụ |
| `--ink` | `#18312b` | Tiêu đề và chữ chính |
| `--muted` | `#4c6059` | Chú thích và chữ phụ |
| `--accent` | `#235748` | Logo, liên kết và nền nút chính |
| `--tint` | `#e9f0e4` | Bước đang mở, ô đánh số, thẻ tóm tắt |
| `--line` | `#c9d2c8` | Viền thẻ và đường phân cách |
| `--control-line` | `#788e82` | Viền ô nhập |
| Viền focus | `#755019` | Điểm focus khi điều hướng bằng bàn phím |

- Nội dung dùng `1rem/1.55`. Tiêu đề `h1` dùng Georgia với `clamp(2rem, 5.2vw, 4.25rem)`. Tiêu đề phần `h2` dùng `1.25rem`.
- Dùng `--s1` đến `--s6` tương ứng **4, 8, 12, 16, 24, 32 px** khi cỡ chữ gốc là 16 px. Dùng các token này cho khoảng cách, padding và bo góc.
- Thẻ `.panel` bo 16 px, padding 16 px trên điện thoại và 24 px từ 768 px. Nút, input và dấu bước bo 8 px.
- Nếu cần màu riêng cho trạng thái cảnh báo, thêm biến có tên rõ nghĩa vào `styles.css` và luôn đi kèm nhãn chữ. Kiểm tra tương phản trước khi dùng.

## 2. Khung trang chung

| Khu vực | Class và quy tắc |
|---|---|
| Đầu trang | Dùng `.site-header` → `.container.masthead`, logo `.wordmark` và dấu chữ **C** với `.brand-mark`. Logo về `index.html`. |
| Tiến trình | Dùng `.steps` theo thứ tự **01 Create Campaign**, **02 Review Applications**, **03 Schedule Interviews**. Chỉ bước của trang hiện tại mang `aria-current="step"`. |
| Nội dung chính | Dùng `<main id="main" class="container">` và liên kết bỏ qua đầu trang `.skip-link`. |
| Mở đầu trang | Dùng `.hero` gồm dòng `.eyebrow`, một `h1` mô tả đúng màn hình và một câu mô tả ngắn. Ví dụ `Recruitment Team Workspace / Step 02`. |
| Khối nội dung | Dùng `.panel`. Với phần đánh số, dùng `.section-heading` và `.section-number` trước tiêu đề `h2`. |
| Nút và liên kết | Dùng `.actions` cho nhóm nút, `.primary` cho hành động chính, `.next-link` cho liên kết sang màn khác. Dùng `button` cho thao tác và `a href` cho điều hướng. |
| Chân trang | Dùng `.container.site-footer` với dòng **ClubFlow / Recruitment** như trang đầu. |

Mỗi trang liên kết đến cùng tệp `styles.css`.

```html
<link rel="stylesheet" href="styles.css">
```

Dùng `.fields`, `.field` và `.wide` cho nhóm trường nhập. Khi cần CSS mới cho bảng hoặc bộ lọc, thêm class mô tả đúng chức năng vào `styles.css` và dùng lại các biến hiện có. Đọc `AGENTS.md` trước khi viết mã.

## 3. Responsive

| Chiều rộng kiểm tra | Cách bố trí theo mẫu |
|---|---|
| **360 px** | Một cột, lề 16 px mỗi bên. Nhóm nút và danh sách bước xuống dòng. Nút và liên kết độc lập cao ít nhất 44 px. |
| **768 px** | Lề 32 px mỗi bên. Các trường phù hợp chia hai cột bằng `.fields`. Trường dài dùng `.wide` để chiếm cả hàng. |
| **1280 px** | Vùng nội dung tối đa 72rem. Từ 1024 px, `.workspace` có thể chia cột chính và cột phụ theo tỷ lệ 2.3:1. Trang có bảng rộng có thể dùng cả chiều ngang vùng nội dung. |

Giữ chiều rộng linh hoạt bằng grid hoặc flex, cho phép chữ và nhóm nút xuống dòng. Khi bảng cần cuộn, đặt cuộn ngang trong khung riêng của bảng để cả trang vẫn vừa màn hình.

## 4. Áp dụng cho hai màn tiếp theo

| Trang | Cách giữ cùng phong cách |
|---|---|
| `review.html` | Đánh dấu bước 02 và dùng tiêu đề **Application Review**. Đặt thống kê, bộ lọc và danh sách vào các `.panel`. Nếu đặt chi tiết cạnh danh sách trên desktop, chuyển chi tiết xuống dưới ở màn hẹp để cả hai phần đọc được. Dùng nhãn chữ cho **Pending Review**, **Shortlisted**, **Rejected**. Liên kết bước tiếp theo trỏ đến `schedule.html`. |
| `schedule.html` | Đánh dấu bước 03 và dùng tiêu đề **Interview Scheduling**. Giữ cùng kiểu thẻ cho thiết lập lịch, bảng lịch và phần tóm tắt. Dùng nhãn chữ **Proposed**, **Unassigned**, **Conflict** hoặc **Confirmed**. Dùng cùng chiến dịch và ngày phỏng vấn mẫu **23/11/2026** từ `index.html`. |

## 5. Kiểm tra trước khi ghép trang

- Mở `index.html` và trang mới cạnh nhau để so logo, tiến trình, cỡ chữ, thẻ và nút.
- Tắt JavaScript. Mở ở **360, 768 và 1280 px**. Kiểm tra nội dung đọc được, không tràn ngang toàn trang và các liên kết trong luồng mở đúng tệp.
- Dùng `Tab` để kiểm tra viền focus. Kiểm tra một `h1`, thứ bậc tiêu đề, nhãn hiển thị cho mọi trường và tương phản chữ.
- Chạy W3C Nu HTML Checker, lưu kết quả và chụp ảnh toàn trang theo rubric.

## Prompt mẫu để giao trang tiếp theo cho AI

```text
Read AGENTS.md, DESIGN_GUIDE.md, index.html, styles.css, the ClubFlow
business specification, and the PA#2 rubric. Build [review.html or
schedule.html] using static HTML and the shared styles.css. Match the
existing header, step indicator, hero typography, panel treatment,
spacing, and button hierarchy. Mark this screen as the current step.
Reuse the existing classes and CSS variables, and add page-specific
classes only where the screen needs them. Write all UI text in English. Use realistic
sample content and relative navigation links. Use semantic HTML,
visible form labels, text status labels, and visible keyboard focus.
Check the page at 360, 768, and 1280 px with JavaScript disabled.
Report the checks actually performed and any remaining checks.
```
