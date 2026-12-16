// Naw Downloader – Cloudflare edge (Workers Free).
// Serves the preview page from the edge and forwards /api/* to the processing backend (Render: yt-dlp, ffmpeg,
// pure-JS extractors). Response bodies are streamed, never buffered, so the Worker stays far below the Free
// plan's 10 ms CPU per request. Heavy work cannot run here on Free (see docs/ARCHITECTURE.md).
import PREVIEW_HTML from '../../public/preview.html';

const MAX_BODY = 32 * 1024;
const PREVIEW_CSP = "default-src 'none'; img-src https:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const FORWARD_REQUEST_HEADERS = ['content-type', 'accept', 'user-agent'];
const FORWARD_RESPONSE_HEADERS = ['content-type', 'content-disposition', 'content-length', 'x-video-count', 'retry-after'];

const json = (status, value) => new Response(JSON.stringify(value), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const backend = String(env.BACKEND_ORIGIN || '').replace(/\/$/, '');

    if (request.method === 'GET' && url.pathname === '/preview') {
      return new Response(PREVIEW_HTML, { headers: {
        'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300',
        'content-security-policy': PREVIEW_CSP, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' } });
    }
    if (request.method === 'GET' && url.pathname === '/edge-health') {
      return json(200, { ok: true, edge: true, backendConfigured: !!backend });
    }
    if (url.pathname.startsWith('/api/diagnostic/')) return json(404, { ok: false, error: 'NOT_FOUND' });
    const proxied = url.pathname === '/' || url.pathname === '/health' || url.pathname.startsWith('/api/');
    if (!proxied) return json(404, { ok: false, error: 'NOT_FOUND' });
    if (!backend) return json(503, { ok: false, error: 'BACKEND_NOT_CONFIGURED' });
    if (!['GET', 'POST'].includes(request.method)) return json(405, { ok: false, error: 'METHOD_NOT_ALLOWED' });

    const headers = new Headers();
    for (const h of FORWARD_REQUEST_HEADERS) { const v = request.headers.get(h); if (v) headers.set(h, v); }
    // The backend rate-limits per client: pass the real client address, never a client-supplied one.
    headers.set('x-forwarded-for', request.headers.get('cf-connecting-ip') || 'unknown');
    headers.set('x-naw-edge', '1');

    let body;
    if (request.method === 'POST') {
      const declared = Number(request.headers.get('content-length') || 0);
      if (declared > MAX_BODY) return json(413, { ok: false, error: 'REQUEST_TOO_LARGE' });
      body = await request.arrayBuffer();
      if (body.byteLength > MAX_BODY) return json(413, { ok: false, error: 'REQUEST_TOO_LARGE' });
    }

    let upstream;
    try {
      upstream = await fetch(backend + url.pathname, { method: request.method, headers, body, redirect: 'manual' });
    } catch {
      return json(502, { ok: false, error: 'BACKEND_UNREACHABLE', message: 'Máy chủ xử lý đang khởi động hoặc tạm thời không truy cập được. Vui lòng thử lại sau ít phút.' });
    }
    const out = new Headers({ 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-naw-edge': '1' });
    for (const h of FORWARD_RESPONSE_HEADERS) { const v = upstream.headers.get(h); if (v) out.set(h, v); }
    return new Response(upstream.body, { status: upstream.status, headers: out });
  },
};
