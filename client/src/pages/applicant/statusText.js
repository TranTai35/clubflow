// What an applicant reads about each stage of one application.
// Wording after a rejection is a team decision (FRONTEND.md, section 5).

export function screeningText(status, interview = null) {
  if (status === 'submitted') return 'Received — waiting for CV screening.';
  if (status === 'shortlisted') {
    return interview
      ? 'Shortlisted — your CV passed screening.'
      : 'Shortlisted — your CV passed screening. Your interview time appears here once the schedule is confirmed.';
  }
  if (status === 'rejected')
    return 'Not shortlisted — this application did not pass CV screening. Your other applications are not affected.';
  return status;
}

export function resultText(result) {
  if (!result) return null;
  return result.decision === 'pass'
    ? 'Passed — welcome to the team.'
    : 'Not selected for this position.';
}
