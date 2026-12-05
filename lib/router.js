import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  PROGRAMS,
  createRegistration,
  listRegistrations,
  updateRegistration,
  deleteRegistration,
  createInquiry,
  listInquiries,
  updateInquiryStatus,
  deleteInquiry,
  getDashboardStats,
  getStorageMode
} from './db.js';

const COOKIE_NAME = 'ro_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Load key=value pairs from .env into process.env if not already defined.
 */
export function loadEnvFile(rootDir = process.cwd()) {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const ALLOWED_ADMIN_EMAIL = 'rosoftwares.co.in@gmail.com';

function getAuthConfig() {
  const email = ALLOWED_ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD || 'rosoftwares@2026';
  const secret = process.env.SESSION_SECRET || crypto
    .createHash('sha256')
    .update(`${email}:${password}:${process.env.VERCEL_PROJECT_ID || 'ro-softwares-session'}`)
    .digest('hex');
  return { email, password, secret };
}

function timingSafeTextEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signSessionToken(email) {
  const { secret } = getAuthConfig();
  const payload = {
    u: email,
    exp: Date.now() + SESSION_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const { email, secret } = getAuthConfig();
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.u || !payload.exp || Date.now() > payload.exp) return null;
    if (!timingSafeTextEqual(String(payload.u).toLowerCase(), email)) return null;
    return { email: payload.u, username: payload.u };
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const value = decodeURIComponent(part.slice(idx + 1).trim());
    cookies[name] = value;
  }
  return cookies;
}

function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[COOKIE_NAME]);
}

function buildSessionCookie(tokenValue, maxAgeSec, req) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);
  const secureFlag = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=${encodeURIComponent(tokenValue)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${secureFlag}`;
}

export function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

async function readJsonBody(req, maxBytes = 64 * 1024) {
  if (req.body !== undefined) {
    if (typeof req.body === 'object' && req.body !== null && !Buffer.isBuffer(req.body)) {
      return req.body;
    }
    const raw = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body || '');
    if (!raw.trim()) return {};
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      throw new Error('Invalid JSON payload.');
    }
  }

  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Request payload too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        resolve(parsed && typeof parsed === 'object' ? parsed : {});
      } catch {
        reject(new Error('Invalid JSON payload.'));
      }
    });

    req.on('error', () => reject(new Error('Failed to read request body.')));
  });
}

function cleanStr(value, maxLen = 300) {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, maxLen);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function handleApi(req, res, parsedUrl) {
  const { pathname, searchParams } = parsedUrl;
  const method = req.method || 'GET';

  if (method === 'GET' && pathname === '/api/health') {
    const storageMode = await getStorageMode();
    return sendJson(res, 200, { ok: true, status: 'healthy', storage_mode: storageMode });
  }

  // Public: Create Course or Internship Registration
  if (method === 'POST' && pathname === '/api/registrations') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }

    const program = cleanStr(body.program, 60);
    const fullName = cleanStr(body.full_name, 120);
    const email = cleanStr(body.email, 160).toLowerCase();
    const phone = cleanStr(body.phone, 30);
    const college = cleanStr(body.college, 180);
    const qualification = cleanStr(body.qualification, 100);
    const enrollmentType = cleanStr(body.enrollment_type, 40);
    const isJdbcBatch = program === 'internship-java-fullstack' && Boolean(body.is_jdbc_batch);
    const jdbcBatchName = cleanStr(body.jdbc_batch_name, 120);
    const jdbcRollNo = cleanStr(body.jdbc_roll_no, 60);
    const city = cleanStr(body.city, 100);
    const notes = cleanStr(body.notes, 1000);

    if (!PROGRAMS[program]) {
      return sendJson(res, 400, { ok: false, error: 'Please select a valid program.' });
    }
    if (fullName.length < 2) {
      return sendJson(res, 400, { ok: false, error: 'Please enter your full name.' });
    }
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' });
    }
    if (!isValidPhone(phone)) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid 10-digit WhatsApp / phone number.' });
    }
    if (college.length < 2) {
      return sendJson(res, 400, { ok: false, error: 'Please enter your college, university, or organization.' });
    }
    if (qualification.length < 2) {
      return sendJson(res, 400, { ok: false, error: 'Please select your degree / current status.' });
    }
    if (isJdbcBatch && jdbcBatchName.length < 2) {
      return sendJson(res, 400, { ok: false, error: 'Please enter your JDBC batch name to apply the 15% discount.' });
    }
    if (isJdbcBatch && jdbcRollNo.length < 1) {
      return sendJson(res, 400, { ok: false, error: 'Please enter your JDBC roll number to apply the 15% discount.' });
    }

    try {
      const registration = await createRegistration({
        program,
        full_name: fullName,
        email,
        phone,
        college,
        qualification,
        enrollment_type: enrollmentType,
        is_jdbc_batch: isJdbcBatch,
        jdbc_batch_name: jdbcBatchName,
        jdbc_roll_no: jdbcRollNo,
        city,
        notes
      });
      return sendJson(res, 201, { ok: true, registration });
    } catch {
      return sendJson(res, 500, { ok: false, error: 'Unable to save registration right now.' });
    }
  }

  // Public: Save Contact Form Inquiry
  if (method === 'POST' && pathname === '/api/inquiries') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }

    const name = cleanStr(body.name, 120);
    const email = cleanStr(body.email, 160).toLowerCase();
    const phone = cleanStr(body.phone, 30);
    const projectType = cleanStr(body.project_type || 'custom', 60);
    const message = cleanStr(body.message, 2000);

    if (name.length < 2) {
      return sendJson(res, 400, { ok: false, error: 'Please enter your name.' });
    }
    if (!isValidEmail(email)) {
      return sendJson(res, 400, { ok: false, error: 'Please enter a valid email address.' });
    }
    if (message.length < 3) {
      return sendJson(res, 400, { ok: false, error: 'Please describe your project inquiry.' });
    }

    const inquiry = await createInquiry({
      name,
      email,
      phone,
      project_type: projectType,
      message
    });
    return sendJson(res, 201, { ok: true, inquiry });
  }

  // Admin Login (Restricted to ALLOWED_ADMIN_EMAIL only)
  if (method === 'POST' && pathname === '/api/admin/login') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }

    const submittedEmail = cleanStr(body.email || body.username, 160).toLowerCase();
    const password = String(body.password || '');
    const auth = getAuthConfig();

    if (!timingSafeTextEqual(submittedEmail, auth.email)) {
      return sendJson(res, 403, { ok: false, error: 'Access denied. Only the authorized admin email is permitted.' });
    }

    if (!timingSafeTextEqual(password, auth.password)) {
      return sendJson(res, 401, { ok: false, error: 'Invalid admin email or password.' });
    }

    const token = signSessionToken(auth.email);
    const cookie = buildSessionCookie(token, Math.floor(SESSION_TTL_MS / 1000), req);
    return sendJson(res, 200, { ok: true, user: { email: auth.email, username: auth.email } }, { 'Set-Cookie': cookie });
  }

  // Admin Logout
  if (method === 'POST' && pathname === '/api/admin/logout') {
    const cookie = buildSessionCookie('', 0, req);
    return sendJson(res, 200, { ok: true }, { 'Set-Cookie': cookie });
  }

  // Admin Session Check
  if (method === 'GET' && pathname === '/api/admin/me') {
    const admin = getAuthenticatedAdmin(req);
    return sendJson(res, 200, {
      ok: true,
      authenticated: Boolean(admin),
      user: admin || null
    });
  }

  // Protected Admin Routes
  if (pathname.startsWith('/api/admin/')) {
    const admin = getAuthenticatedAdmin(req);
    if (!admin) {
      return sendJson(res, 401, { ok: false, error: 'Authentication required.' });
    }

    if (method === 'GET' && pathname === '/api/admin/stats') {
      return sendJson(res, 200, { ok: true, stats: await getDashboardStats() });
    }

    if (method === 'GET' && pathname === '/api/admin/registrations') {
      const registrations = await listRegistrations({
        program: searchParams.get('program') || 'all',
        status: searchParams.get('status') || 'all',
        search: searchParams.get('search') || ''
      });
      return sendJson(res, 200, { ok: true, registrations });
    }

    if (method === 'GET' && pathname === '/api/admin/registrations/export') {
      const rows = await listRegistrations({
        program: searchParams.get('program') || 'all',
        status: searchParams.get('status') || 'all',
        search: searchParams.get('search') || ''
      });
      const headers = [
        'Reg Code',
        'Program',
        'Full Name',
        'Email',
        'Phone / WhatsApp',
        'College / Organization',
        'Degree / Status',
        'Enrollment / Track',
        'JDBC Batch Student',
        'JDBC Batch Name',
        'JDBC Roll No',
        'Base Fee (INR)',
        'Discount (%)',
        'Final Fee (INR)',
        'City',
        'Status',
        'Applicant Notes',
        'Admin Notes',
        'Registered At'
      ];
      const csvLines = [headers.map(escapeCsvCell).join(',')];
      for (const r of rows) {
        csvLines.push([
          r.reg_code,
          r.program_title,
          r.full_name,
          r.email,
          r.phone,
          r.college,
          r.qualification,
          r.fee_label || r.enrollment_type,
          r.is_jdbc_batch ? 'Yes' : 'No',
          r.jdbc_batch_name || '',
          r.jdbc_roll_no || '',
          r.base_fee || '',
          r.discount_percent ? `${r.discount_percent}%` : '0%',
          r.final_fee || '',
          r.city,
          r.status,
          r.notes,
          r.admin_notes,
          r.created_at
        ].map(escapeCsvCell).join(','));
      }
      const csvBody = csvLines.join('\r\n');
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="ro-softwares-registrations.csv"',
        'Cache-Control': 'no-store'
      });
      res.end(csvBody);
      return;
    }

    const regMatch = pathname.match(/^\/api\/admin\/registrations\/(\d+)$/);
    if (regMatch) {
      const id = Number(regMatch[1]);
      if (method === 'PATCH') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
        try {
          const updated = await updateRegistration(id, {
            status: body.status !== undefined ? cleanStr(body.status, 30) : undefined,
            admin_notes: body.admin_notes !== undefined ? cleanStr(body.admin_notes, 2000) : undefined
          });
          if (!updated) return sendJson(res, 404, { ok: false, error: 'Registration not found.' });
          return sendJson(res, 200, { ok: true, registration: updated });
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
      }

      if (method === 'DELETE') {
        const deleted = await deleteRegistration(id);
        if (!deleted) return sendJson(res, 404, { ok: false, error: 'Registration not found.' });
        return sendJson(res, 200, { ok: true });
      }
    }

    if (method === 'GET' && pathname === '/api/admin/inquiries') {
      const inquiries = await listInquiries({
        status: searchParams.get('status') || 'all',
        search: searchParams.get('search') || ''
      });
      return sendJson(res, 200, { ok: true, inquiries });
    }

    const inqMatch = pathname.match(/^\/api\/admin\/inquiries\/(\d+)$/);
    if (inqMatch) {
      const id = Number(inqMatch[1]);
      if (method === 'PATCH') {
        let body;
        try {
          body = await readJsonBody(req);
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
        try {
          const updated = await updateInquiryStatus(id, cleanStr(body.status, 30));
          if (!updated) return sendJson(res, 404, { ok: false, error: 'Inquiry not found.' });
          return sendJson(res, 200, { ok: true, inquiry: updated });
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
      }

      if (method === 'DELETE') {
        const deleted = await deleteInquiry(id);
        if (!deleted) return sendJson(res, 404, { ok: false, error: 'Inquiry not found.' });
        return sendJson(res, 200, { ok: true });
      }
    }
  }

  return sendJson(res, 404, { ok: false, error: 'API endpoint not found.' });
}
