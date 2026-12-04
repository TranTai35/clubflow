// CV uploads (S5, R2). The rules (PA#4 rubric, docs/api/03-applications.md):
//   - a PDF: the file's first bytes are %PDF-; its name and declared type are not trusted;
//   - at most 5 MB (5 242 880 bytes): Multer stops reading past the limit;
//   - kept in memory until every check of the application has passed, so a
//     refused file is never written anywhere;
//   - stored in UPLOAD_DIR (outside server/src/) under a name the server makes
//     up; the client's file name is only shown, never used as a path;
//   - served back as application/pdf with nosniff, never as HTML.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { config } from './config.js';

export const MAX_CV_BYTES = 5 * 1024 * 1024;
export const CV_TOO_LARGE = 'The CV must be at most 5 MB.';
export const CV_NOT_PDF = 'The CV must be a PDF file.';
export const CV_MISSING = 'Attach your CV as a PDF.';

const PDF_MAGIC = Buffer.from('%PDF-', 'latin1');
const STORED_NAME = /^[0-9a-f-]{36}\.pdf$|^A\d{2,6}\.pdf$/; // made up here, or the seed's A01.pdf …

const parser = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8', // Vietnamese file names arrive as UTF-8
  limits: {
    fileSize: MAX_CV_BYTES,
    files: 1,
    fields: 40,
    fieldSize: 64 * 1024,
    parts: 41,
  },
}).single('cv');

/**
 * Reads the application form (multipart/form-data) into req.body and req.file.
 * A form Multer refuses (a CV over 5 MB, a second file, too many fields) is not
 * answered here: the problem is left in req.uploadError as { field, message }
 * so the route can answer in the contract's order (409 CAMPAIGN_CLOSED first,
 * then 400).
 */
export function readApplicationForm(req, res, next) {
  parser(req, res, (err) => {
    if (!err) return next();
    if (!(err instanceof multer.MulterError) && !/multipart|form/i.test(err.message ?? '')) return next(err);
    req.file = undefined;
    req.body = req.body && typeof req.body === 'object' ? req.body : {};
    if (err.code === 'LIMIT_FILE_SIZE') req.uploadError = { field: 'cv', message: CV_TOO_LARGE };
    else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') req.uploadError = { field: 'cv', message: 'Attach one CV, in the field cv.' };
    else req.uploadError = { field: 'form', message: 'The form could not be read. Send it as multipart/form-data.' };
    next();
  });
}

/** True when the bytes are a PDF: they start with %PDF-. */
export const isPdf = (bytes) => Buffer.isBuffer(bytes) && bytes.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC);

/** The message for the uploaded CV, or null when it is acceptable. */
export function cvProblem(file) {
  if (!file || !file.buffer?.length) return CV_MISSING;
  if (file.buffer.length > MAX_CV_BYTES) return CV_TOO_LARGE;
  if (!isPdf(file.buffer)) return CV_NOT_PDF;
  return null;
}

/** The name shown for the CV: the last part of what the client sent, never a path. */
export function cvDisplayName(original) {
  const last = String(original ?? '').split(/[/\\]/).pop();
  // eslint-disable-next-line no-control-regex
  const clean = last.replace(/[\u0000-\u001f\u007f"]/g, '').trim().slice(0, 120);
  return clean && clean !== '.' && clean !== '..' ? clean : 'cv.pdf';
}

/** Writes the CV under a new random name in UPLOAD_DIR and returns that name. */
export function storeCv(bytes) {
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const name = `${crypto.randomUUID()}.pdf`;
  fs.writeFileSync(path.join(config.uploadDir, name), bytes, { flag: 'wx' });
  return name;
}

/** Removes a CV written by storeCv (when the database refused the application). */
export function removeCv(name) {
  try {
    fs.rmSync(cvPath(name), { force: true });
  } catch {
    /* already gone */
  }
}

/** The path of a stored CV; only names the server made up are accepted. */
export function cvPath(name) {
  if (!STORED_NAME.test(name)) throw new Error(`not a stored CV name: ${name}`);
  return path.join(config.uploadDir, name);
}
