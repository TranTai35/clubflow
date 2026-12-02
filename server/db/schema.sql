-- ClubFlow PA#4 database schema (PostgreSQL 14+).
--
-- `npm run seed` drops these tables, runs this file and loads the seed, so
-- running it twice gives the same state. Field names follow docs/api/ in
-- snake_case. Dates are DATE (YYYY-MM-DD); clock times of the interview day
-- are TEXT 'HH:MM', as the contract writes them; moments are TIMESTAMPTZ.

-- Accounts. No self-registration: the seed creates them. Passwords are
-- bcrypt hashes only; there is no column for a password as text.
CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('executive', 'applicant', 'interviewer')),
  email         TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash TEXT NOT NULL CHECK (password_hash LIKE '$2%')
);

-- The club's rooms (GET /api/rooms).
CREATE TABLE rooms (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

-- The campaign as published. The Executive's unpublished draft is kept whole
-- in `draft` (the campaign object of docs/api/04-campaign.md); it is NULL when
-- the draft equals the published version.
CREATE TABLE campaigns (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL CHECK (char_length(name) <= 120),
  host_club      TEXT NOT NULL CHECK (char_length(host_club) <= 120),
  description    TEXT NOT NULL CHECK (char_length(description) <= 2000),
  opens_on       DATE NOT NULL,
  closes_on      DATE NOT NULL,
  interview_date DATE NOT NULL,
  instructions   TEXT NOT NULL CHECK (char_length(instructions) <= 2000),
  phase          TEXT NOT NULL CHECK (phase IN ('open', 'closed', 'confirmed')),
  published_at   TIMESTAMPTZ NOT NULL,
  draft          JSONB,
  draft_saved_at TIMESTAMPTZ,
  CHECK (closes_on > opens_on),
  CHECK (interview_date > closes_on),
  CHECK ((draft IS NULL) = (draft_saved_at IS NULL))
);

CREATE TABLE departments (
  id          TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  sort_order  INTEGER NOT NULL
);

-- A position that has applications cannot be removed (POSITION_IN_USE):
-- applications.position_id references it without ON DELETE.
CREATE TABLE positions (
  id            TEXT PRIMARY KEY,
  department_id TEXT NOT NULL REFERENCES departments (id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  quota         INTEGER NOT NULL CHECK (quota >= 1),
  description   TEXT NOT NULL,
  requirements  TEXT NOT NULL,
  sort_order    INTEGER NOT NULL
);

-- The interview-day slots applicants choose from (availability).
CREATE TABLE slots (
  id          TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
  start_time  TEXT NOT NULL CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  end_time    TEXT NOT NULL CHECK (end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  CHECK (end_time > start_time)
);

-- Interview setup (docs/api/02-setup.md): one slot duration, the rooms in
-- use, each interviewer's positions and available times.
CREATE TABLE interview_setup (
  campaign_id   TEXT PRIMARY KEY REFERENCES campaigns (id) ON DELETE CASCADE,
  slot_duration INTEGER NOT NULL CHECK (slot_duration IN (15, 20, 30))
);

CREATE TABLE setup_rooms (
  campaign_id TEXT NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
  room_id     TEXT NOT NULL REFERENCES rooms (id),
  sort_order  INTEGER NOT NULL,
  PRIMARY KEY (campaign_id, room_id)
);

CREATE TABLE interviewer_positions (
  interviewer_id TEXT NOT NULL REFERENCES users (id),
  position_id    TEXT NOT NULL REFERENCES positions (id) ON DELETE CASCADE,
  PRIMARY KEY (interviewer_id, position_id)
);

CREATE TABLE interviewer_availability (
  interviewer_id TEXT NOT NULL REFERENCES users (id),
  start_time     TEXT NOT NULL CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  end_time       TEXT NOT NULL CHECK (end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  sort_order     INTEGER NOT NULL,
  PRIMARY KEY (interviewer_id, start_time),
  CHECK (end_time > start_time)
);

-- One application per applicant and position. Ids are A01, A02, …; the next
-- new one is max + 1 (A09 after the seed). The CV file lives in UPLOAD_DIR
-- under cv_stored_name; cv_file_name and cv_size are what the API shows.
-- `note` is the Executive's internal screening note: never sent to an
-- applicant or an interviewer. The result is recorded, then published.
CREATE TABLE applications (
  id                  TEXT PRIMARY KEY CHECK (id ~ '^A[0-9]{2,}$'),
  applicant_id        TEXT NOT NULL REFERENCES users (id),
  position_id         TEXT NOT NULL REFERENCES positions (id),
  full_name           TEXT NOT NULL,
  student_id          TEXT NOT NULL CHECK (student_id ~ '^[0-9]{8}$'),
  email               TEXT NOT NULL,
  phone               TEXT NOT NULL CHECK (phone ~ '^0[0-9]{9}$'),
  faculty             TEXT NOT NULL,
  statement           TEXT NOT NULL,
  cv_file_name        TEXT NOT NULL,
  cv_size             INTEGER NOT NULL CHECK (cv_size > 0 AND cv_size <= 5242880),
  cv_stored_name      TEXT NOT NULL,
  note                TEXT NOT NULL DEFAULT '',
  status              TEXT NOT NULL CHECK (status IN ('submitted', 'shortlisted', 'rejected')),
  submitted_at        TIMESTAMPTZ NOT NULL,
  result_decision     TEXT CHECK (result_decision IN ('pass', 'fail')),
  result_published_at TIMESTAMPTZ,
  UNIQUE (applicant_id, position_id),
  CHECK (result_published_at IS NULL OR result_decision IS NOT NULL)
);

CREATE TABLE application_availability (
  application_id TEXT NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  slot_id        TEXT NOT NULL REFERENCES slots (id),
  PRIMARY KEY (application_id, slot_id)
);

-- The interview schedule (docs/api/05-schedule.md): status none → draft →
-- confirmed, the parameters of the last generation, and one row per
-- shortlisted application that has been placed or left unassigned.
CREATE TABLE schedules (
  campaign_id         TEXT PRIMARY KEY REFERENCES campaigns (id) ON DELETE CASCADE,
  status              TEXT NOT NULL CHECK (status IN ('none', 'draft', 'confirmed')),
  interview_date      DATE,
  window_start        TEXT CHECK (window_start ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  window_end          TEXT CHECK (window_end ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  duration            INTEGER CHECK (duration IN (15, 20, 30)),
  saved_at            TIMESTAMPTZ,
  confirmed_at        TIMESTAMPTZ,
  has_unsaved_changes BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (status = 'none' OR (interview_date IS NOT NULL AND window_start IS NOT NULL AND window_end IS NOT NULL AND duration IS NOT NULL)),
  CHECK ((status = 'confirmed') = (confirmed_at IS NOT NULL))
);

-- A row is either placed (time, interviewer and room) or unassigned with a reason.
CREATE TABLE schedule_rows (
  application_id    TEXT PRIMARY KEY REFERENCES applications (id) ON DELETE CASCADE,
  start_time        TEXT CHECK (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  end_time          TEXT CHECK (end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  interviewer_id    TEXT REFERENCES users (id),
  room_id           TEXT REFERENCES rooms (id),
  unassigned_reason TEXT,
  CHECK (
    (start_time IS NOT NULL AND end_time IS NOT NULL AND interviewer_id IS NOT NULL AND room_id IS NOT NULL AND unassigned_reason IS NULL AND end_time > start_time)
    OR (start_time IS NULL AND end_time IS NULL AND interviewer_id IS NULL AND room_id IS NULL AND unassigned_reason IS NOT NULL)
  )
);

-- One assessment per interview, by the assigned interviewer.
CREATE TABLE assessments (
  application_id TEXT PRIMARY KEY REFERENCES applications (id) ON DELETE CASCADE,
  interviewer_id TEXT NOT NULL REFERENCES users (id),
  score          INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
  recommendation TEXT NOT NULL CHECK (recommendation IN ('pass', 'fail')),
  comments       TEXT NOT NULL CHECK (char_length(comments) BETWEEN 1 AND 1000),
  submitted_at   TIMESTAMPTZ NOT NULL
);

-- In-app notifications to applicants. The API shows the id as 'n-<id>'.
CREATE TABLE notifications (
  id             SERIAL PRIMARY KEY,
  user_id        TEXT NOT NULL REFERENCES users (id),
  application_id TEXT NOT NULL REFERENCES applications (id) ON DELETE CASCADE,
  kind           TEXT NOT NULL,
  message        TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL,
  read           BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX applications_applicant_idx ON applications (applicant_id);
CREATE INDEX applications_position_idx ON applications (position_id);
CREATE INDEX notifications_user_idx ON notifications (user_id);
