import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const ALLOWED_ADMIN_EMAIL = 'rosoftwares.co.in@gmail.com';
export const COOKIE_NAME = 'ro_admin_session';
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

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

export function getAuthConfig() {
  const email = ALLOWED_ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD || 'rosoftwares@2026';
  const secret = process.env.SESSION_SECRET || crypto
    .createHash('sha256')
    .update(`${email}:${password}:${process.env.VERCEL_PROJECT_ID || 'ro-softwares-session'}`)
    .digest('hex');
  return { email, password, secret };
}

export function timingSafeTextEqual(a, b) {
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signSessionToken(email) {
  const { secret } = getAuthConfig();
  const payload = {
    u: email,
    exp: Date.now() + SESSION_TTL_MS
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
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

export function parseCookies(req) {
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

export function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req);
  return verifySessionToken(cookies[COOKIE_NAME]);
}

export function buildSessionCookie(tokenValue, maxAgeSec, req) {
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);
  const secureFlag = isHttps ? '; Secure' : '';
  return `${COOKIE_NAME}=${encodeURIComponent(tokenValue)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${secureFlag}`;
}
