// npm run seed — rebuilds the database from server/db/schema.sql and loads the
// same data as the PA#3 mock (mock/data/), as decided in docs/decisions.md.
//
// It drops the ClubFlow tables first, so it works on an empty database and on a
// seeded one, and running it twice gives the same state. Everything happens in
// one transaction: if a step fails, the database is left as it was.
//
// `npm run seed` runs this file; tests import `seed()` and call it before they start.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { pool, withTransaction } from '../src/db.js';

const REPO_DIR = path.resolve(config.serverDir, '..');
const DATA_DIR = path.join(REPO_DIR, 'mock', 'data');
const SCHEMA_FILE = path.join(config.serverDir, 'db', 'schema.sql');

// docs/decisions.md, 2026-12-01: the seed puts this internal note on A01.
const A01_NOTE = 'Strong writing sample. Ask about deadlines in the interview.';

// Children before parents, so the drop order never matters.
const TABLES = [
  'notifications', 'assessments', 'schedule_rows', 'schedules',
  'application_availability', 'applications',
  'interviewer_availability', 'interviewer_positions', 'setup_rooms', 'interview_setup',
  'slots', 'positions', 'departments', 'campaigns', 'rooms', 'users',
];

const readJson = (name) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), 'utf8'));

const users = readJson('users.json');
const rooms = readJson('rooms.json');
const campaign = readJson('campaign.json');
const setup = readJson('setup.json');
const applications = readJson('applications.json');
const sampleCv = fs.readFileSync(path.join(DATA_DIR, 'sample-cv.pdf'));

/** INSERT one row; `row` maps column names to values. */
async function insert(client, table, row) {
  const cols = Object.keys(row);
  const params = cols.map((_, i) => `$${i + 1}`).join(', ');
  await client.query(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${params})`, Object.values(row));
}

/** The stored CVs: every seeded application gets the mock's sample PDF. */
function resetUploads() {
  fs.mkdirSync(config.uploadDir, { recursive: true });
  for (const f of fs.readdirSync(config.uploadDir)) {
    if (f.toLowerCase().endsWith('.pdf')) fs.rmSync(path.join(config.uploadDir, f));
  }
  for (const a of applications) fs.writeFileSync(path.join(config.uploadDir, `${a.id}.pdf`), sampleCv);
}

/** Rebuilds the tables and loads the seed. Uses the shared pool and leaves it open. */
export async function seed() {
  // Hash before the transaction: bcrypt is slow on purpose.
  const hashes = new Map();
  for (const u of users) hashes.set(u.id, await bcrypt.hash(u.password, 10));

  await withTransaction(async (client) => {
    await client.query(`DROP TABLE IF EXISTS ${TABLES.join(', ')} CASCADE`);
    await client.query(fs.readFileSync(SCHEMA_FILE, 'utf8'));

    for (const u of users) {
      await insert(client, 'users', { id: u.id, name: u.name, role: u.role, email: u.email.toLowerCase(), password_hash: hashes.get(u.id) });
    }

    for (const [i, r] of rooms.entries()) {
      await insert(client, 'rooms', { id: r.id, name: r.name, sort_order: i });
    }

    await insert(client, 'campaigns', {
      id: campaign.id,
      name: campaign.name,
      host_club: campaign.hostClub,
      description: campaign.description,
      opens_on: campaign.opensOn,
      closes_on: campaign.closesOn,
      interview_date: campaign.interviewDate,
      instructions: campaign.instructions,
      phase: 'open',
      published_at: campaign.publishedAt,
      draft: null,
      draft_saved_at: null,
    });
    for (const [i, d] of campaign.departments.entries()) {
      await insert(client, 'departments', { id: d.id, campaign_id: campaign.id, name: d.name, sort_order: i });
      for (const [j, p] of d.positions.entries()) {
        await insert(client, 'positions', {
          id: p.id, department_id: d.id, title: p.title, quota: p.quota,
          description: p.description, requirements: p.requirements, sort_order: j,
        });
      }
    }
    for (const s of campaign.slots) {
      await insert(client, 'slots', { id: s.id, campaign_id: campaign.id, start_time: s.start, end_time: s.end });
    }

    await insert(client, 'interview_setup', { campaign_id: campaign.id, slot_duration: setup.slotDuration });
    for (const [i, roomId] of setup.roomIds.entries()) {
      await insert(client, 'setup_rooms', { campaign_id: campaign.id, room_id: roomId, sort_order: i });
    }
    for (const iv of setup.interviewers) {
      for (const positionId of iv.positionIds) {
        await insert(client, 'interviewer_positions', { interviewer_id: iv.id, position_id: positionId });
      }
      for (const [i, r] of iv.availability.entries()) {
        await insert(client, 'interviewer_availability', { interviewer_id: iv.id, start_time: r.start, end_time: r.end, sort_order: i });
      }
    }

    for (const a of applications) {
      await insert(client, 'applications', {
        id: a.id,
        applicant_id: a.applicantId,
        position_id: a.positionId,
        full_name: a.fullName,
        student_id: a.studentId,
        email: a.email,
        phone: a.phone,
        faculty: a.faculty,
        statement: a.statement,
        cv_file_name: a.cv.fileName,
        cv_size: a.cv.size,
        cv_stored_name: `${a.id}.pdf`,
        note: a.id === 'A01' ? A01_NOTE : a.note,
        status: a.status,
        submitted_at: a.submittedAt,
        result_decision: null,
        result_published_at: null,
      });
      for (const slotId of a.availability) {
        await insert(client, 'application_availability', { application_id: a.id, slot_id: slotId });
      }
    }

    await insert(client, 'schedules', { campaign_id: campaign.id, status: 'none', has_unsaved_changes: false });
  });

  resetUploads();
}

async function main() {
  try {
    await seed();
    const { rows } = await pool.query(`
      SELECT (SELECT count(*) FROM users)::int AS users,
             (SELECT count(*) FROM applications)::int AS applications,
             (SELECT count(*) FROM rooms)::int AS rooms,
             (SELECT 'A' || lpad((max(substring(id FROM 2)::int) + 1)::text, 2, '0') FROM applications) AS next_id`);
    const c = rows[0];
    console.log(`Seeded: ${c.users} users, ${c.applications} applications, ${c.rooms} rooms, campaign ${campaign.id} (open). Next application id: ${c.next_id}.`);
    console.log(`CVs in ${config.uploadDir}`);
  } catch (err) {
    console.error('Seed failed.');
    console.error(`  ${err.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

// Only when run as `node scripts/seed.js`, not when a test imports seed().
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
