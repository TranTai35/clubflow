// Client-side checks that mirror docs/api/. The API checks again; its 400
// details use the same keys, so both land on the same fields.

import { countWords } from './format.js';

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const MAX_CV_BYTES = 5 * 1024 * 1024;

const blank = (v) => typeof v !== 'string' || !v.trim();

/** docs/api/01-auth.md */
export function validateSignIn(v) {
  const e = {};
  if (!EMAIL.test(v.email.trim())) e.email = 'Nhập địa chỉ e-mail.';
  if (!v.password) e.password = 'Nhập mật khẩu.';
  return e;
}

/** docs/api/03-applications.md — POST /api/applications */
export function validateApplication(v) {
  const e = {};
  if (!v.positionId) e.positionId = 'Chọn một vị trí của chiến dịch này.';
  const name = v.fullName.trim();
  if (name.length < 2 || name.length > 100) e.fullName = 'Nhập họ và tên.';
  if (!/^\d{8}$/.test(v.studentId.trim())) e.studentId = 'Nhập MSSV gồm 8 chữ số.';
  if (!EMAIL.test(v.email.trim())) e.email = 'Enter an e-mail address.';
  if (!/^0\d{9}$/.test(v.phone.trim())) e.phone = 'Nhập số điện thoại 10 chữ số, bắt đầu bằng 0.';
  const fac = v.faculty.trim();
  if (fac.length < 2 || fac.length > 100) e.faculty = 'Nhập khoa hoặc ngành học.';
  const n = countWords(v.statement);
  if (n === 0) e.statement = 'Hãy viết thư động lực.';
  else if (n > 300) e.statement = `Thư động lực tối đa 300 từ (hiện có ${n} từ).`;
  if (v.availability.length === 0) e.availability = 'Chọn ít nhất một khung giờ bạn có thể tham gia.';
  if (!v.cv) e.cv = 'Đính kèm CV dạng PDF.';
  else if (!(v.cv.type === 'application/pdf' || /\.pdf$/i.test(v.cv.name))) e.cv = 'CV phải là tệp PDF.';
  else if (v.cv.size > MAX_CV_BYTES) e.cv = 'CV tối đa 5 MB.';
  return e;
}

const TEXT_LIMITS = { name: 120, hostClub: 120, description: 2000, instructions: 2000 };

/** Quota typed in a number input → number | null | NaN (not a whole number 1–50). */
export function quotaValue(raw) {
  if (raw === '' || raw == null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 50 ? n : NaN;
}

/** docs/api/04-campaign.md — the limits checked on Save as Draft. */
export function validateCampaignDraft(v) {
  const e = {};
  for (const [k, max] of Object.entries(TEXT_LIMITS)) if (v[k].length > max) e[k] = `Tối đa ${max} ký tự.`;
  v.departments.forEach((d, i) => {
    if (d.name.length > 80) e[`departments[${i}].name`] = 'Tối đa 80 ký tự.';
    d.positions.forEach((p, j) => {
      const at = `departments[${i}].positions[${j}]`;
      if (p.title.length > 80) e[`${at}.title`] = 'Tối đa 80 ký tự.';
      if (Number.isNaN(quotaValue(p.quota))) e[`${at}.quota`] = 'Nhập chỉ tiêu từ 1 đến 50.';
      if (p.description.length > 1000) e[`${at}.description`] = 'Tối đa 1000 ký tự.';
      if (p.requirements.length > 1000) e[`${at}.requirements`] = 'Tối đa 1000 ký tự.';
    });
  });
  return e;
}

/** docs/api/04-campaign.md — what Publish Campaign needs. */
export function validateCampaignPublish(v) {
  const e = validateCampaignDraft(v);
  const need = {
    name: 'Nhập tên chiến dịch.',
    hostClub: 'Nhập câu lạc bộ tổ chức.',
    description: 'Nhập mô tả.',
    opensOn: 'Nhập ngày mở nhận hồ sơ.',
    closesOn: 'Nhập hạn nộp hồ sơ.',
    interviewDate: 'Nhập ngày phỏng vấn.',
    instructions: 'Nhập hướng dẫn ứng tuyển.',
  };
  for (const [k, msg] of Object.entries(need)) if (!e[k] && blank(v[k])) e[k] = msg;
  if (!e.opensOn && !e.closesOn && v.closesOn <= v.opensOn) e.closesOn = 'Hạn nộp phải sau ngày mở nhận hồ sơ.';
  if (!e.closesOn && !e.interviewDate && v.interviewDate <= v.closesOn) e.interviewDate = 'Ngày phỏng vấn phải sau hạn nộp hồ sơ.';
  if (v.departments.length === 0) e.departments = 'Thêm ít nhất một ban.';
  v.departments.forEach((d, i) => {
    const at = `departments[${i}]`;
    if (!e[`${at}.name`] && blank(d.name)) e[`${at}.name`] = 'Nhập tên ban.';
    if (d.positions.length === 0) e[`${at}.positions`] = 'Thêm ít nhất một vị trí.';
    d.positions.forEach((p, j) => {
      const pat = `${at}.positions[${j}]`;
      if (!e[`${pat}.title`] && blank(p.title)) e[`${pat}.title`] = 'Nhập tên vị trí.';
      if (!e[`${pat}.quota`] && quotaValue(p.quota) === null) e[`${pat}.quota`] = 'Nhập chỉ tiêu từ 1 đến 50.';
      if (!e[`${pat}.description`] && blank(p.description)) e[`${pat}.description`] = 'Nhập mô tả vị trí.';
      if (!e[`${pat}.requirements`] && blank(p.requirements)) e[`${pat}.requirements`] = 'Nhập yêu cầu.';
    });
  });
  return e;
}

export const hasErrors = (e) => Object.keys(e).length > 0;

/** Moves the keyboard focus to the first field with an error (fields carry their key in data-field). */
export function focusFirstError(errors) {
  const keys = Object.keys(errors);
  if (!keys.length) return;
  requestAnimationFrame(() => {
    const all = Array.from(document.querySelectorAll('[data-field]'));
    const el = all.find((x) => keys.includes(x.getAttribute('data-field')));
    if (el) el.focus();
  });
}
