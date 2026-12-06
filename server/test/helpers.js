// Shared by the rule tests: a fresh seed, the app on a free port, sign-in, JSON
// calls and multipart applications. Every request is a real HTTP request to the
// Express app, as the rubric asks.
//
// `npm test` runs on an empty database: each test that changes data starts from
// freshSeed(), so the tests create what they need and do not depend on order.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';

const SERVER_DIR = path.resolve(import.meta.dirname, '..');

/** Rebuilds the database and the CV folder with `npm run seed` (scripts/seed.js). */
export function freshSeed() {
  execFileSync(process.execPath, [path.join(SERVER_DIR, 'scripts', 'seed.js')], {
    cwd: SERVER_DIR,
    stdio: 'ignore',
  });
}

/** Starts the app on a free port; returns { base, close }. */
export async function startApp() {
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  return {
    base: `http://localhost:${server.address().port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Sends one request; JSON bodies are encoded, FormData is sent as multipart. */
export async function call(base, pathname, { method = 'GET', token, body, form } = {}) {
  const headers = {};
  if (token) headers.authorization = `Bearer ${token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) {
    headers['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(base + pathname, { method, headers, body: payload });
  const type = res.headers.get('content-type') ?? '';
  const bytes = Buffer.from(await res.arrayBuffer());
  const json = type.includes('application/json') && bytes.length ? JSON.parse(bytes.toString('utf8')) : null;
  return { status: res.status, headers: res.headers, body: json, bytes };
}

/** The token of a demo account (FRONTEND.md, Demo accounts). */
export async function signIn(base, name) {
  const r = await call(base, '/api/auth/login', {
    method: 'POST',
    body: { email: `${name.toLowerCase()}@clubflow.test`, password: `${name.toLowerCase()}-demo` },
  });
  assert.equal(r.status, 200, `sign-in as ${name}`);
  return r.body.token;
}

// What each applicant writes on the form (mock/data/users.json, applications.json).
export const STUDENTS = {
  studentA: { fullName: 'Student A', studentId: '24120001', email: 'studenta@clubflow.test', phone: '0901000001', faculty: 'Information Technology' },
  studentB: { fullName: 'Lê Thu Hà', studentId: '24120002', email: 'studentb@clubflow.test', phone: '0901000002', faculty: 'Information Technology' },
  studentC: { fullName: 'Phạm Quốc Bảo', studentId: '24120003', email: 'studentc@clubflow.test', phone: '0901000003', faculty: 'Business Administration' },
  studentD: { fullName: 'Đỗ Đức Thắng', studentId: '24120004', email: 'studentd@clubflow.test', phone: '0901000004', faculty: 'Business Administration' },
  studentE: { fullName: 'Vũ Mai Linh', studentId: '24120005', email: 'studente@clubflow.test', phone: '0901000005', faculty: 'Journalism and Communication' },
};

export const MAX_CV_BYTES = 5 * 1024 * 1024; // 5 242 880, the contract's limit

/** A small real PDF of `size` bytes (it starts with %PDF-). */
export function pdfBytes(size = 2048) {
  const head = Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'latin1');
  const tail = Buffer.from('\n%%EOF\n', 'latin1');
  const body = Buffer.alloc(Math.max(0, size - head.length - tail.length), 0x20);
  return Buffer.concat([head, body, tail]).subarray(0, size);
}

/**
 * The application form as multipart/form-data. `fields` overrides the student's
 * own values; `cv` is { name, type, bytes } (a 2 KB PDF by default).
 */
export function applicationForm(student, { positionId, availability = ['slot-0900'], statement, cv, ...fields } = {}) {
  const form = new FormData();
  const values = {
    positionId,
    ...STUDENTS[student],
    statement: statement ?? 'I would like to help the club and learn from the team.',
    ...fields,
  };
  for (const [k, v] of Object.entries(values)) if (v !== undefined) form.append(k, v);
  for (const slot of availability) form.append('availability', slot);
  const file = cv ?? { name: `${student}-cv.pdf`, type: 'application/pdf', bytes: pdfBytes() };
  if (file) form.append('cv', new Blob([file.bytes], { type: file.type }), file.name);
  return form;
}

/** The files in UPLOAD_DIR, sorted. */
export function storedFiles() {
  if (!fs.existsSync(config.uploadDir)) return [];
  return fs.readdirSync(config.uploadDir).sort();
}

/** The ids of the applications the Executive sees. */
export async function applicationIds(base, execToken) {
  const r = await call(base, '/api/applications', { token: execToken });
  assert.equal(r.status, 200);
  return r.body.items.map((a) => a.id);
}
