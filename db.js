import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_LOCAL_DB_PATH = path.resolve(process.cwd(), 'data', 'ro_softwares.db');
const TMP_JSON_DB_PATH = '/tmp/ro_softwares_db.json';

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

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS registrations (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_registrations_program ON registrations(program)`,
  `CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations(status)`,
  `CREATE INDEX IF NOT EXISTS idx_registrations_created ON registrations(created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    project_type TEXT NOT NULL DEFAULT 'custom',
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_inquiries_status ON inquiries(status)`,
  `CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries(created_at DESC)`
];

let backendPromise = null;

function getTursoConfig() {
  const rawUrl = (process.env.TURSO_DATABASE_URL || process.env.LIBSQL_URL || '').trim();
  const authToken = (process.env.TURSO_AUTH_TOKEN || process.env.LIBSQL_AUTH_TOKEN || '').trim();
  if (!rawUrl) return null;
  const httpUrl = rawUrl.replace(/^libsql:\/\//i, 'https://').replace(/\/+$/, '');
  return { httpUrl, authToken };
}

function toTursoArg(val) {
  if (val === null || val === undefined) return { type: 'null' };
  if (typeof val === 'number') {
    return Number.isInteger(val)
      ? { type: 'integer', value: String(val) }
      : { type: 'float', value: val };
  }
  return { type: 'text', value: String(val) };
}

function parseTursoRows(resultObj) {
  const cols = (resultObj.cols || []).map((c) => c.name);
  const rows = resultObj.rows || [];
  return rows.map((row) => {
    const obj = {};
    cols.forEach((col, i) => {
      const cell = row[i];
      if (!cell || cell.type === 'null') {
        obj[col] = null;
      } else if (cell.type === 'integer') {
        obj[col] = Number(cell.value);
      } else if (cell.type === 'float') {
        obj[col] = Number(cell.value);
      } else {
        obj[col] = cell.value;
      }
    });
    return obj;
  });
}

async function createTursoBackend(config) {
  async function execPipeline(statements) {
    const requests = statements.map((stmt) => ({
      type: 'execute',
      stmt: typeof stmt === 'string'
        ? { sql: stmt }
        : { sql: stmt.sql, args: (stmt.args || []).map(toTursoArg) }
    }));
    requests.push({ type: 'close' });

    const headers = { 'Content-Type': 'application/json' };
    if (config.authToken) {
      headers.Authorization = `Bearer ${config.authToken}`;
    }

    const res = await fetch(`${config.httpUrl}/v2/pipeline`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ requests })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Turso HTTP error (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const results = [];
    for (const item of data.results || []) {
      if (item.type === 'error') {
        throw new Error(item.error?.message || 'Turso SQL execution failed.');
      }
      if (item.type === 'ok' && item.response?.type === 'execute') {
        results.push(item.response.result);
      }
    }
    return results;
  }

  await execPipeline(SCHEMA_STATEMENTS);

  return {
    mode: 'turso',
    async queryAll(sql, args = []) {
      const [res] = await execPipeline([{ sql, args }]);
      return parseTursoRows(res);
    },
    async queryGet(sql, args = []) {
      const rows = await this.queryAll(sql, args);
      return rows[0] || null;
    },
    async run(sql, args = []) {
      const [res] = await execPipeline([{ sql, args }]);
      return {
        lastInsertRowid: Number(res.last_insert_rowid || 0),
        changes: Number(res.affected_row_count || 0)
      };
    }
  };
}

async function createSqliteBackend() {
  const { DatabaseSync } = await import('node:sqlite');
  const isVercel = Boolean(process.env.VERCEL);
  const dbPath = path.resolve(
    process.env.DB_PATH || (isVercel ? '/tmp/ro_softwares.db' : DEFAULT_LOCAL_DB_PATH)
  );
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const sql of SCHEMA_STATEMENTS) {
    db.exec(sql);
  }

  return {
    mode: isVercel ? 'tmp-sqlite' : 'local-sqlite',
    async queryAll(sql, args = []) {
      return db.prepare(sql).all(...args);
    },
    async queryGet(sql, args = []) {
      return db.prepare(sql).get(...args) || null;
    },
    async run(sql, args = []) {
      const res = db.prepare(sql).run(...args);
      return {
        lastInsertRowid: Number(res.lastInsertRowid || 0),
        changes: Number(res.changes || 0)
      };
    }
  };
}

function createTmpJsonBackend() {
  const filePath = process.env.JSON_DB_PATH || TMP_JSON_DB_PATH;

  function readStore() {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return {
          nextRegId: parsed.nextRegId || 1,
          nextInqId: parsed.nextInqId || 1,
          registrations: Array.isArray(parsed.registrations) ? parsed.registrations : [],
          inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : []
        };
      }
    } catch {
      // Fall through to empty store
    }
    return { nextRegId: 1, nextInqId: 1, registrations: [], inquiries: [] };
  }

  function writeStore(store) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(store, null, 2), 'utf8');
  }

  return {
    mode: 'tmp-json',
    readStore,
    writeStore
  };
}

async function getBackend() {
  if (!backendPromise) {
    backendPromise = (async () => {
      const turso = getTursoConfig();
      if (turso) {
        return await createTursoBackend(turso);
      }

      try {
        return await createSqliteBackend();
      } catch {
        return createTmpJsonBackend();
      }
    })().catch((err) => {
      backendPromise = null;
      throw err;
    });
  }
  return backendPromise;
}

export async function getStorageMode() {
  const backend = await getBackend();
  return backend.mode;
}

/**
 * Create a new course or internship registration with a unique sequential code.
 */
export async function createRegistration(data) {
  const programMeta = PROGRAMS[data.program];
  if (!programMeta) {
    throw new Error('Invalid program selected.');
  }

  const enrollmentType = data.program === 'genai-2027'
    ? (data.enrollment_type === 'group_10_plus' ? 'group_10_plus' : 'individual')
    : 'standard';

  const feeLabel = programMeta.fees[enrollmentType] || Object.values(programMeta.fees)[0];
  const now = new Date().toISOString();
  const backend = await getBackend();

  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    const rowId = store.nextRegId++;
    const regCode = `${programMeta.codePrefix}-${String(rowId).padStart(4, '0')}`;
    const record = {
      id: rowId,
      reg_code: regCode,
      program: programMeta.id,
      program_title: programMeta.title,
      full_name: data.full_name,
      email: data.email,
      phone: data.phone,
      college: data.college,
      qualification: data.qualification,
      enrollment_type: enrollmentType,
      fee_label: feeLabel,
      city: data.city || '',
      notes: data.notes || '',
      status: 'pending',
      admin_notes: '',
      created_at: now,
      updated_at: now
    };
    store.registrations.push(record);
    backend.writeStore(store);
    return record;
  }

  const tempCode = `TEMP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const res = await backend.run(
    `INSERT INTO registrations (
      reg_code, program, program_title, full_name, email, phone,
      college, qualification, enrollment_type, fee_label, city, notes,
      status, admin_notes, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?, ?)`,
    [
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
    ]
  );

  const rowId = res.lastInsertRowid;
  const regCode = `${programMeta.codePrefix}-${String(rowId).padStart(4, '0')}`;
  await backend.run('UPDATE registrations SET reg_code = ? WHERE id = ?', [regCode, rowId]);
  return getRegistrationById(rowId);
}

export async function getRegistrationById(id) {
  const backend = await getBackend();
  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    return store.registrations.find((r) => r.id === Number(id)) || null;
  }
  return backend.queryGet('SELECT * FROM registrations WHERE id = ?', [Number(id)]);
}

export async function listRegistrations({ program = 'all', status = 'all', search = '' } = {}) {
  const backend = await getBackend();
  const q = search && search.trim() ? search.trim().toLowerCase() : '';

  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    return store.registrations
      .filter((r) => {
        if (program && program !== 'all' && r.program !== program) return false;
        if (status && status !== 'all' && r.status !== status) return false;
        if (q) {
          const hay = [r.reg_code, r.full_name, r.email, r.phone, r.college, r.city]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.id - a.id);
  }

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

  if (q) {
    const like = `%${search.trim()}%`;
    conditions.push(
      '(reg_code LIKE ? OR full_name LIKE ? OR email LIKE ? OR phone LIKE ? OR college LIKE ? OR city LIKE ?)'
    );
    params.push(like, like, like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return backend.queryAll(`SELECT * FROM registrations ${whereClause} ORDER BY id DESC`, params);
}

export async function updateRegistration(id, { status, admin_notes }) {
  const existing = await getRegistrationById(id);
  if (!existing) return null;

  const nextStatus = status !== undefined ? status : existing.status;
  if (!VALID_REG_STATUSES.includes(nextStatus)) {
    throw new Error('Invalid status value.');
  }

  const nextNotes = admin_notes !== undefined ? String(admin_notes) : existing.admin_notes;
  const now = new Date().toISOString();
  const backend = await getBackend();

  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    const target = store.registrations.find((r) => r.id === Number(id));
    if (!target) return null;
    target.status = nextStatus;
    target.admin_notes = nextNotes;
    target.updated_at = now;
    backend.writeStore(store);
    return target;
  }

  await backend.run(
    'UPDATE registrations SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?',
    [nextStatus, nextNotes, now, Number(id)]
  );
  return getRegistrationById(id);
}

export async function deleteRegistration(id) {
  const backend = await getBackend();
  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    const before = store.registrations.length;
    store.registrations = store.registrations.filter((r) => r.id !== Number(id));
    if (store.registrations.length === before) return false;
    backend.writeStore(store);
    return true;
  }
  const res = await backend.run('DELETE FROM registrations WHERE id = ?', [Number(id)]);
  return res.changes > 0;
}

export async function createInquiry(data) {
  const now = new Date().toISOString();
  const backend = await getBackend();

  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    const rowId = store.nextInqId++;
    const record = {
      id: rowId,
      name: data.name,
      email: data.email,
      phone: data.phone || '',
      project_type: data.project_type || 'custom',
      message: data.message,
      status: 'new',
      created_at: now
    };
    store.inquiries.push(record);
    backend.writeStore(store);
    return record;
  }

  const res = await backend.run(
    `INSERT INTO inquiries (name, email, phone, project_type, message, status, created_at)
     VALUES (?, ?, ?, ?, ?, 'new', ?)`,
    [data.name, data.email, data.phone || '', data.project_type || 'custom', data.message, now]
  );

  return backend.queryGet('SELECT * FROM inquiries WHERE id = ?', [res.lastInsertRowid]);
}

export async function listInquiries({ status = 'all', search = '' } = {}) {
  const backend = await getBackend();
  const q = search && search.trim() ? search.trim().toLowerCase() : '';

  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    return store.inquiries
      .filter((inq) => {
        if (status && status !== 'all' && inq.status !== status) return false;
        if (q) {
          const hay = [inq.name, inq.email, inq.phone, inq.message].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.id - a.id);
  }

  const conditions = [];
  const params = [];

  if (status && status !== 'all') {
    conditions.push('status = ?');
    params.push(status);
  }

  if (q) {
    const like = `%${search.trim()}%`;
    conditions.push('(name LIKE ? OR email LIKE ? OR phone LIKE ? OR message LIKE ?)');
    params.push(like, like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return backend.queryAll(`SELECT * FROM inquiries ${whereClause} ORDER BY id DESC`, params);
}

export async function updateInquiryStatus(id, status) {
  if (!VALID_INQUIRY_STATUSES.includes(status)) {
    throw new Error('Invalid inquiry status.');
  }

  const backend = await getBackend();
  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    const target = store.inquiries.find((i) => i.id === Number(id));
    if (!target) return null;
    target.status = status;
    backend.writeStore(store);
    return target;
  }

  const res = await backend.run('UPDATE inquiries SET status = ? WHERE id = ?', [status, Number(id)]);
  if (res.changes === 0) return null;
  return backend.queryGet('SELECT * FROM inquiries WHERE id = ?', [Number(id)]);
}

export async function deleteInquiry(id) {
  const backend = await getBackend();
  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    const before = store.inquiries.length;
    store.inquiries = store.inquiries.filter((i) => i.id !== Number(id));
    if (store.inquiries.length === before) return false;
    backend.writeStore(store);
    return true;
  }
  const res = await backend.run('DELETE FROM inquiries WHERE id = ?', [Number(id)]);
  return res.changes > 0;
}

export async function getDashboardStats() {
  const backend = await getBackend();

  if (backend.mode === 'tmp-json') {
    const store = backend.readStore();
    const regs = store.registrations;
    const inqs = store.inquiries;
    return {
      total_registrations: regs.length,
      genai_count: regs.filter((r) => r.program === 'genai-2027').length,
      internship_count: regs.filter((r) => r.program === 'internship-java-fullstack').length,
      pending_count: regs.filter((r) => r.status === 'pending').length,
      confirmed_count: regs.filter((r) => r.status === 'confirmed').length,
      total_inquiries: inqs.length,
      new_inquiries: inqs.filter((i) => i.status === 'new').length,
      storage_mode: backend.mode
    };
  }

  const regStats = await backend.queryGet(`
    SELECT
      COUNT(*) AS total_registrations,
      SUM(CASE WHEN program = 'genai-2027' THEN 1 ELSE 0 END) AS genai_count,
      SUM(CASE WHEN program = 'internship-java-fullstack' THEN 1 ELSE 0 END) AS internship_count,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
      SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) AS confirmed_count
    FROM registrations
  `);

  const inquiryStats = await backend.queryGet(`
    SELECT
      COUNT(*) AS total_inquiries,
      SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_inquiries
    FROM inquiries
  `);

  return {
    total_registrations: Number(regStats?.total_registrations || 0),
    genai_count: Number(regStats?.genai_count || 0),
    internship_count: Number(regStats?.internship_count || 0),
    pending_count: Number(regStats?.pending_count || 0),
    confirmed_count: Number(regStats?.confirmed_count || 0),
    total_inquiries: Number(inquiryStats?.total_inquiries || 0),
    new_inquiries: Number(inquiryStats?.new_inquiries || 0),
    storage_mode: backend.mode
  };
}
