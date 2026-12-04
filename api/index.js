import { handleApi, sendJson } from '../lib/router.js';

export default async function handler(req, res) {
  try {
    const parsedUrl = new URL(req.url || '/api/health', `https://${req.headers.host || 'localhost'}`);
    await handleApi(req, res, parsedUrl);
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: 'Internal server error.',
      detail: process.env.VERCEL ? undefined : err?.message
    });
  }
}
