import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { handleApi, sendJson } from './router.js';

const ROOT_DIR = process.cwd();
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
  'admin.html',
  'style.css',
  'script.js',
  'admin.js',
  'ROLogo.jpeg',
  'hero-studio.jpg',
  'REHAN PROFILE.jpg'
]);

const PUBLIC_DIRS = ['projects/', 'Team/'];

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

export function createServer() {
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
    } catch {
      sendJson(res, 500, { ok: false, error: 'Internal server error.' });
    }
  });
}

const isDirectRun = process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isDirectRun) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`RO Softwares server running at http://localhost:${PORT}`);
    console.log(`Admin Panel available at http://localhost:${PORT}/admin`);
  });
}
