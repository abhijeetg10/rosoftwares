import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi, sendJson } from './lib/router.js';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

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
  'programs.html',
  'admin.html',
  'assets/css/style.css',
  'assets/js/script.js',
  'assets/js/admin.js',
  'assets/images/ROLogo.jpeg',
  'assets/images/hero-studio.jpg'
]);

const LEGACY_ALIASES = new Map([
  ['style.css', 'assets/css/style.css'],
  ['script.js', 'assets/js/script.js'],
  ['admin.js', 'assets/js/admin.js'],
  ['ROLogo.jpeg', 'assets/images/ROLogo.jpeg'],
  ['hero-studio.jpg', 'assets/images/hero-studio.jpg']
]);

const PUBLIC_DIRS = ['assets/images/projects/'];

function resolveStaticPath(relPath) {
  const candidates = [
    path.resolve(process.cwd(), relPath),
    path.resolve(MODULE_DIR, relPath)
  ];

  for (const candidate of candidates) {
    const base = candidate.startsWith(process.cwd() + path.sep) ? process.cwd() : MODULE_DIR;
    if (!candidate.startsWith(base + path.sep)) continue;
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function serveStaticFile(res, urlPath) {
  let relPath = decodeURIComponent(urlPath).replace(/^\/+/, '').replace(/\/+$/, '');
  if (relPath === '') relPath = 'index.html';
  if (relPath === 'programs') relPath = 'programs.html';
  if (relPath === 'admin') relPath = 'admin.html';
  if (relPath === 'favicon.ico') relPath = 'assets/images/ROLogo.jpeg';
  if (LEGACY_ALIASES.has(relPath)) relPath = LEGACY_ALIASES.get(relPath);
  if (relPath.startsWith('projects/')) relPath = `assets/images/${relPath}`;

  const isAllowedFile = PUBLIC_FILES.has(relPath);
  const isAllowedDir = PUBLIC_DIRS.some((dir) => relPath.startsWith(dir));

  if (!isAllowedFile && !isAllowedDir) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const resolved = resolveStaticPath(relPath);
  if (!resolved) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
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

export function createServer() {
  return http.createServer(async (req, res) => {
    try {
      const proto = req.headers['x-forwarded-proto'] || 'http';
      const parsedUrl = new URL(req.url || '/', `${proto}://${req.headers.host || 'localhost'}`);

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
    } catch {
      sendJson(res, 500, { ok: false, error: 'Internal server error.' });
    }
  });
}

const server = createServer();
export default server;

const isDirectRun = !process.env.VERCEL &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  server.listen(PORT, () => {
    console.log(`RO Softwares server running at http://localhost:${PORT}`);
    console.log(`Admin Panel available at http://localhost:${PORT}/admin`);
  });
}
