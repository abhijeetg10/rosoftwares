import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'ro_softwares.db');

export const PROGRAMS = {
  'genai-2027': {
    id: 'genai-2027',
    codePrefix: 'RO-GENAI',
    title: 'GenAI 2027 — Level 1 Crash Course',
    shortLabel: 'GenAI 2027 Course',
    fees: {
      individual: '₹999 (Individual)',
      group_10_plus: '₹799 / student (Group of 10+)'
    }
  },
  'internship-java-fullstack': {
    id: 'internship-java-fullstack',
    codePrefix: 'RO-INT',
    title: '6-Month Certified Industrial Internship – RecPro Java Full Stack Development',
    shortLabel: '6-Month Industrial Internship',
    fees: {
      standard: 'Certified Industrial Internship (Work From Home)'
    }
  }
};

export const VALID_REG_STATUSES = ['pending', 'contacted', 'confirmed', 'cancelled'];
export const VALID_INQUIRY_STATUSES = ['new', 'reviewed', 'replied'];

let dbInstance = null;

/**
 * Initialize and return the singleton SQLite database connection.
 */
export function getDb(customPath) {
  if (dbInstance) return dbInstance;

  const dbPath = path.resolve(customPath || process.env.DB_PATH || DEFAULT_DB_PATH);
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reg_code TEXT UNIQUE NOT NULL,
      program TEXT NOT NULL,
      program_title TEXT NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      college TEXT NOT NULL,
      qualification TEXT NOT NULL,
      enrollment_type TEXT NOT NULL DEFAULT 'standard',
      fee_label TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_registrations_program ON registrations(program);
    CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations(status);
    CREATE INDEX IF NOT EXISTS idx_registrations_created ON registrations(created_at DESC);

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      project_type TEXT NOT NULL DEFAULT 'custom',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries(status);
    CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at DESC);
  `);

  dbInstance = db;
  return dbInstance;
}

/**
 * Create a new course or internship registration with a unique sequential code.
 */
export function createRegistration(data) {
  const db = getDb();
  const programMeta = PROGRAMS[data.program];
  if (!programMeta) {
    throw new Error('Invalid program selected.');
  }

  const enrollmentType = data.program === 'genai-2027'
    ? (data.enrollment_type === 'group_10_plus' ? 'group_10_plus' : 'individual')
    : 'standard';

  const feeLabel = programMeta.fees[enrollmentType] || Object.values(programMeta.fees)[0];
  const now = new Date().toISOString();
  const tempCode = `TEMP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  db.exec('BEGIN');
  try {
    const insertStmt = db.prepare(`
      INSERT INTO registrations (
        reg_code, program, program_title, full_name, email, phone,
        college, qualification, enrollment_type, fee_label, city, notes,
        status, admin_notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?, ?)
    `);

    const result = insertStmt.run(
      tempCode,
      programMeta.id,
      programMeta.title,
      data.full_name,
      data.email,
      data.phone,
      data.college,
      data.qualification,
      enrollmentType,
      feeLabel,
      data.city || '',
      data.notes || '',
      now,
      now
    );

    const rowId = Number(result.lastInsertRowid);
    const regCode = `${programMeta.codePrefix}-${String(rowId).padStart(4, '0')}`;

    db.prepare('UPDATE registrations SET reg_code = ? WHERE id = ?').run(regCode, rowId);
    db.exec('COMMIT');

    return getRegistrationById(rowId);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

/**
 * Retrieve a single registration record by numeric ID.
 */
export function getRegistrationById(id) {
  const db = getDb();
  return db.prepare('SELECT * FROM registrations WHERE id = ?').get(Number(id)) || null;
}

/**
 * List registrations with optional program, status, and search filters.
 */
export function listRegistrations({ program = 'all', status = 'all', search = '' } = {}) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (program && program !== 'all') {
    conditions.push('program = ?');
    params.push(program);
  }

  if (status && status !== 'all') {
    conditions.push('status = ?');
    params.push(status);
  }

  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    conditions.push(
      '(reg_code LIKE ? OR full_name LIKE ? OR email LIKE ? OR phone LIKE ? OR college LIKE ? OR city LIKE ?)'
    );
    params.push(q, q, q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(`SELECT * FROM registrations ${whereClause} ORDER BY id DESC`)
    .all(...params);
}

/**
 * Update registration status and/or admin notes.
 */
export function updateRegistration(id, { status, admin_notes }) {
  const db = getDb();
  const existing = getRegistrationById(id);
  if (!existing) return null;

  const nextStatus = status !== undefined ? status : existing.status;
  if (!VALID_REG_STATUSES.includes(nextStatus)) {
    throw new Error('Invalid status value.');
  }

  const nextNotes = admin_notes !== undefined ? String(admin_notes) : existing.admin_notes;
  const now = new Date().toISOString();

  db.prepare(`
    UPDATE registrations
    SET status = ?, admin_notes = ?, updated_at = ?
    WHERE id = ?
  `).run(nextStatus, nextNotes, now, Number(id));

  return getRegistrationById(id);
}

/**
 * Delete a registration record by ID.
 */
export function deleteRegistration(id) {
  const db = getDb();
  const res = db.prepare('DELETE FROM registrations WHERE id = ?').run(Number(id));
  return res.changes > 0;
}

/**
 * Save a contact form inquiry to the database.
 */
export function createInquiry(data) {
  const db = getDb();
  const now = new Date().toISOString();

  const res = db.prepare(`
    INSERT INTO inquiries (name, email, phone, project_type, message, status, created_at)
    VALUES (?, ?, ?, ?, ?, 'new', ?)
  `).run(
    data.name,
    data.email,
    data.phone || '',
    data.project_type || 'custom',
    data.message,
    now
  );

  return db.prepare('SELECT * FROM inquiries WHERE id = ?').get(Number(res.lastInsertRowid));
}

/**
 * List contact inquiries with optional status and search filters.
 */
export function listInquiries({ status = 'all', search = '' } = {}) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('status = ?');
    params.push(status);
  }

  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    conditions.push('(name LIKE ? OR email LIKE ? OR phone LIKE ? OR message LIKE ?)');
    params.push(q, q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(`SELECT * FROM inquiries ${whereClause} ORDER BY id DESC`)
    .all(...params);
}

/**
 * Update an inquiry's status.
 */
export function updateInquiryStatus(id, status) {
  const db = getDb();
  if (!VALID_INQUIRY_STATUSES.includes(status)) {
    throw new Error('Invalid inquiry status.');
  }
  const res = db.prepare('UPDATE inquiries SET status = ? WHERE id = ?').run(status, Number(id));
  if (res.changes === 0) return null;
  return db.prepare('SELECT * FROM inquiries WHERE id = ?').get(Number(id));
}

/**
 * Delete a contact inquiry by ID.
 */
export function deleteInquiry(id) {
  const db = getDb();
  const res = db.prepare('DELETE FROM inquiries WHERE id = ?').run(Number(id));
  return res.changes > 0;
}

/**
 * Compute aggregate counts for the Admin Dashboard overview.
 */
export function getDashboardStats() {
  const db = getDb();

  const regStats = db.prepare(`
    SELECT
      COUNT(*) AS total_registrations,
      SUM(CASE WHEN program = 'genai-2027' THEN 1 ELSE 0 END) AS genai_count,
      SUM(CASE WHEN program = 'internship-java-fullstack' THEN 1 ELSE 0 END) AS internship_count,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
      SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_count
    FROM registrations
  `).get();

  const inquiryStats = db.prepare(`
    SELECT
      COUNT(*) AS total_inquiries,
      SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_inquiries
    FROM inquiries
  `).get();

  return {
    total_registrations: Number(regStats.total_registrations || 0),
    genai_count: Number(regStats.genai_count || 0),
    internship_count: Number(regStats.internship_count || 0),
    pending_count: Number(regStats.pending_count || 0),
    confirmed_count: Number(regStats.confirmed_count || 0),
    total_inquiries: Number(inquiryStats.total_inquiries || 0),
    new_inquiries: Number(inquiryStats.new_inquiries || 0)
  };
}
