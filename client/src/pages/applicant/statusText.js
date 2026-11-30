// What an applicant reads about each stage of one application.
// Wording after a rejection is a team decision (FRONTEND.md, section 5).

export function screeningText(status, interview = null) {
  if (status === 'submitted') return 'Đã nhận — đang chờ duyệt hồ sơ.';
  if (status === 'shortlisted') {
    return interview ? 'Đạt vòng hồ sơ.' : 'Đạt vòng hồ sơ. Giờ phỏng vấn sẽ hiện ở đây khi lịch được chốt.';
  }
  if (status === 'rejected') return 'Không đạt vòng hồ sơ. Các hồ sơ khác của bạn không bị ảnh hưởng.';
  return status;
}

export function resultText(result) {
  if (!result) return null;
  return result.decision === 'pass' ? 'Đạt — chào mừng bạn đến với đội.' : 'Chưa được chọn cho vị trí này.';
}
