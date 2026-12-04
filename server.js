import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  getDb,
  PROGRAMS,
  createRegistration,
  listRegistrations,
  updateRegistration,
  deleteRegistration,
  createInquiry,
  listInquiries,
  updateInquiryStatus,
  deleteInquiry,
  getDashboardStats
} from './db.js';

const ROOT_DIR = process.cwd();

/**
 * Load key=value pairs from .env into process.env if not already defined.
 */
function loadEnvFile() {
  const envPath = path.join(ROOT_DIR, '.env');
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

const PORT = Number(process.env.PORT || 3000);
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'rosoftwares@2026';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'ro_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.csv': 'text/csv; charset=utf-8'
};

const PUBLIC_FILES = new Set([
  'index.html',
  'admin.html',
  'style.css',
  'script.js',
  'admin.js',
  'ROLogo.jpeg',
  'hero-studio.jpg',
  'REHAN PROFILE.jpg'
]);

const PUBLIC_DIRS = ['projects/', 'Team/'];

function timingSafeTextEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signSessionToken(username) {
  const payload = {
    u: username,
    exp: Date.now() + SESSION_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.u || !payload.exp || Date.now() > payload.exp) return null;
    return { username: payload.u };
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

function sendJson(res, statusCode, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 64 * 1024) {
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
  // Neutralize spreadsheet formula triggers
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function serveStaticFile(res, urlPath) {
  let relPath = decodeURIComponent(urlPath).replace(/^\/+/, '');
  if (relPath === '') relPath = 'index.html';
  if (relPath === 'admin') relPath = 'admin.html';

  const isAllowedFile = PUBLIC_FILES.has(relPath);
  const isAllowedDir = PUBLIC_DIRS.some((dir) => relPath.startsWith(dir));

  if (!isAllowedFile && !isAllowedDir) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const resolved = path.resolve(ROOT_DIR, relPath);
  if (!resolved.startsWith(ROOT_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

async function handleApi(req, res, parsedUrl) {
  const { pathname, searchParams } = parsedUrl;
  const method = req.method || 'GET';

  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, status: 'healthy' });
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

    try {
      const registration = createRegistration({
        program,
        full_name: fullName,
        email,
        phone,
        college,
        qualification,
        enrollment_type: enrollmentType,
        city,
        notes
      });
      return sendJson(res, 201, { ok: true, registration });
    } catch (err) {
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

    const inquiry = createInquiry({
      name,
      email,
      phone,
      project_type: projectType,
      message
    });
    return sendJson(res, 201, { ok: true, inquiry });
  }

  // Admin Login
  if (method === 'POST' && pathname === '/api/admin/login') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }

    const username = cleanStr(body.username, 100);
    const password = String(body.password || '');

    if (!timingSafeTextEqual(username, ADMIN_USERNAME) || !timingSafeTextEqual(password, ADMIN_PASSWORD)) {
      return sendJson(res, 401, { ok: false, error: 'Invalid username or password.' });
    }

    const token = signSessionToken(username);
    const cookie = `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
    return sendJson(res, 200, { ok: true, user: { username } }, { 'Set-Cookie': cookie });
  }

  // Admin Logout
  if (method === 'POST' && pathname === '/api/admin/logout') {
    const cookie = `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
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
      return sendJson(res, 200, { ok: true, stats: getDashboardStats() });
    }

    if (method === 'GET' && pathname === '/api/admin/registrations') {
      const registrations = listRegistrations({
        program: searchParams.get('program') || 'all',
        status: searchParams.get('status') || 'all',
        search: searchParams.get('search') || ''
      });
      return sendJson(res, 200, { ok: true, registrations });
    }

    if (method === 'GET' && pathname === '/api/admin/registrations/export') {
      const rows = listRegistrations({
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
          const updated = updateRegistration(id, {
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
        const deleted = deleteRegistration(id);
        if (!deleted) return sendJson(res, 404, { ok: false, error: 'Registration not found.' });
        return sendJson(res, 200, { ok: true });
      }
    }

    if (method === 'GET' && pathname === '/api/admin/inquiries') {
      const inquiries = listInquiries({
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
          const updated = updateInquiryStatus(id, cleanStr(body.status, 30));
          if (!updated) return sendJson(res, 404, { ok: false, error: 'Inquiry not found.' });
          return sendJson(res, 200, { ok: true, inquiry: updated });
        } catch (err) {
          return sendJson(res, 400, { ok: false, error: err.message });
        }
      }

      if (method === 'DELETE') {
        const deleted = deleteInquiry(id);
        if (!deleted) return sendJson(res, 404, { ok: false, error: 'Inquiry not found.' });
        return sendJson(res, 200, { ok: true });
      }
    }
  }

  return sendJson(res, 404, { ok: false, error: 'API endpoint not found.' });
}

export function createServer() {
  getDb();

  return http.createServer(async (req, res) => {
    try {
      const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (parsedUrl.pathname.startsWith('/api/')) {
        await handleApi(req, res, parsedUrl);
        return;
      }

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Method Not Allowed');
        return;
      }

      serveStaticFile(res, parsedUrl.pathname);
    } catch (err) {
      sendJson(res, 500, { ok: false, error: 'Internal server error.' });
    }
  });
}

// Start server when run directly
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
if (isDirectRun) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`RO Softwares server running at http://localhost:${PORT}`);
    console.log(`Admin Panel available at http://localhost:${PORT}/admin`);
  });
}
