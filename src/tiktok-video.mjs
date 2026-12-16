// TikTok video without yt-dlp: reads the public web page's hydration JSON (the data the TikTok website
// itself renders from) and downloads the playback stream with the cookies that page set — the same
// requests a browser makes. download_addr / downloadAddr (watermarked "save" asset) is never used.
// Works with any fetch implementation (Node, Cloudflare Workers).

export class TikTokVideoError extends Error {
  constructor(code, message, status = 422) { super(message); this.code = code; this.status = status; }
}

const MAX_HTML = 3 * 1024 * 1024;
const MAX_VIDEO = 35 * 1024 * 1024;
const CDN = ['tiktokcdn.com', 'tiktokcdn-us.com', 'tiktokcdn-eu.com', 'tiktokv.com', 'tiktokv.us', 'tiktokv.eu',
  'byteoversea.com', 'ibyteimg.com', 'muscdn.com', 'tiktok.com'];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export function allowedTikTokVideoHost(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port &&
      CDN.some(d => u.hostname === d || u.hostname.endsWith('.' + d));
  } catch { return false; }
}

function hydration(html) {
  for (const id of ['__UNIVERSAL_DATA_FOR_REHYDRATION__', 'SIGI_STATE']) {
    const m = html.match(new RegExp('<script[^>]*\\bid=["\']' + id + '["\'][^>]*>([\\s\\S]*?)</script>', 'i'));
    if (m) { try { return JSON.parse(m[1]); } catch { /* next */ } }
  }
  return null;
}

function findItem(data, id) {
  const scope = data?.__DEFAULT_SCOPE__?.['webapp.video-detail'];
  const item = scope?.itemInfo?.itemStruct;
  if (item?.video) return item;
  const module = data?.ItemModule;                       // older SIGI_STATE layout
  if (module && typeof module === 'object') return (id && module[id]) || Object.values(module)[0] || null;
  return null;
}

/** Video candidates from the page, best first. Never includes downloadAddr. */
export function parseTikTokVideoHtml(html, postId) {
  const data = hydration(html);
  if (!data) return { ok: false, error: 'TIKTOK_DATA_NOT_FOUND' };
  const scope = data?.__DEFAULT_SCOPE__?.['webapp.video-detail'];
  if (scope && Number(scope.statusCode) && Number(scope.statusCode) !== 0) {
    return { ok: false, error: 'TIKTOK_ITEM_UNAVAILABLE', statusCode: Number(scope.statusCode) };
  }
  const item = findItem(data, postId);
  const video = item?.video;
  if (!video) return { ok: false, error: 'TIKTOK_DATA_NOT_FOUND' };
  if (item.imagePost) return { ok: false, error: 'TIKTOK_NOT_A_VIDEO' };
  const candidates = [];
  for (const b of Array.isArray(video.bitrateInfo) ? video.bitrateInfo : []) {
    const pa = b?.PlayAddr || {};
    for (const url of Array.isArray(pa.UrlList) ? pa.UrlList : []) {
      if (!allowedTikTokVideoHost(url)) continue;
      candidates.push({ url, kind: 'bitrateInfo', width: Number(pa.Width) || null, height: Number(pa.Height) || null,
        bitrate: Number(b.Bitrate) || 0, size: Number(pa.DataSize) || null, codec: String(b.CodecType || '').slice(0, 20) });
    }
  }
  if (typeof video.playAddr === 'string' && allowedTikTokVideoHost(video.playAddr)) {
    candidates.push({ url: video.playAddr, kind: 'playAddr', width: Number(video.width) || null,
      height: Number(video.height) || null, bitrate: Number(video.bitrate) || 0, size: null, codec: String(video.codecType || '') });
  }
  // bitrateInfo entries carry their real resolution; playAddr (default quality) is the last resort.
  candidates.sort((a, b) => Number(a.kind === 'playAddr') - Number(b.kind === 'playAddr') ||
    (b.height || 0) - (a.height || 0) || b.bitrate - a.bitrate);
  return { ok: true, id: String(item.id || postId || ''), duration: Number(video.duration) || null, candidates };
}

function cookieHeader(response) {
  const list = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : String(response.headers.get('set-cookie') || '').split(/,(?=\s*[A-Za-z0-9_\-]+=)/);
  return list.map(c => c.split(';')[0].trim()).filter(c => /^[A-Za-z0-9_\-]+=/.test(c)).join('; ');
}

async function bounded(response, limit, code) {
  const declared = Number(response.headers.get('content-length') || 0);
  if (declared > limit) throw new TikTokVideoError(code, 'Tệp vượt giới hạn dung lượng.');
  const reader = response.body?.getReader?.();
  if (!reader) return new Uint8Array(await response.arrayBuffer());
  const chunks = []; let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) { await reader.cancel().catch(() => {}); throw new TikTokVideoError(code, 'Tệp vượt giới hạn dung lượng.'); }
    chunks.push(value);
  }
  const out = new Uint8Array(total); let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.byteLength; }
  return out;
}

/**
 * Downloads a public TikTok video. `postUrl` must already be a canonical https://www.tiktok.com/@user/video/<id>.
 */
export async function downloadTikTokVideo(postUrl, { fetcher = fetch, maxBytes = MAX_VIDEO } = {}) {
  let u;
  try { u = new URL(postUrl); } catch { throw new TikTokVideoError('INVALID_URL', 'Liên kết không hợp lệ.'); }
  const m = u.pathname.match(/^\/@[^/]+\/video\/(\d{6,25})\/?$/);
  if (u.protocol !== 'https:' || !['www.tiktok.com', 'tiktok.com', 'm.tiktok.com'].includes(u.hostname) || !m) {
    throw new TikTokVideoError('INVALID_URL', 'Chỉ nhận liên kết video TikTok dạng /@user/video/id.');
  }
  let page;
  try {
    page = await fetcher('https://www.tiktok.com' + u.pathname, { redirect: 'manual', signal: AbortSignal.timeout(15000),
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-US,en;q=0.9' } });
  } catch { throw new TikTokVideoError('TIKTOK_NETWORK_FAILED', 'Không truy cập được TikTok.'); }
  if (!page.ok) throw new TikTokVideoError('TIKTOK_PAGE_RESTRICTED', 'TikTok không trả trang công khai (HTTP ' + page.status + ').');
  const html = new TextDecoder().decode(await bounded(page, MAX_HTML, 'TIKTOK_PAGE_TOO_LARGE'));
  const parsed = parseTikTokVideoHtml(html, m[1]);
  if (!parsed.ok) {
    const challenge = /captcha|verify to continue|security check/i.test(html);
    throw new TikTokVideoError(challenge ? 'TIKTOK_CHALLENGE' : parsed.error,
      challenge ? 'TikTok yêu cầu xác minh với máy chủ; không thể tải tự động.' : 'Trang TikTok không có dữ liệu video công khai.');
  }
  if (parsed.duration && parsed.duration > 600) throw new TikTokVideoError('VIDEO_TOO_LONG', 'Chỉ hỗ trợ video tối đa 10 phút.');
  const usable = parsed.candidates.filter(c => !c.size || c.size <= maxBytes);
  if (!usable.length) throw new TikTokVideoError('TIKTOK_NO_PLAYBACK_SOURCE', 'Không có nguồn phát phù hợp dung lượng.');
  const cookie = cookieHeader(page);
  const reasons = [];
  for (const c of usable.slice(0, 6)) {
    // Follow redirects by hand so every hop is checked against the CDN allowlist before it is requested.
    let url = c.url, res = null, failed = null;
    for (let hop = 0; hop < 4; hop++) {
      try {
        res = await fetcher(url, { redirect: 'manual', signal: AbortSignal.timeout(30000),
          headers: { 'user-agent': UA, referer: 'https://www.tiktok.com/', accept: 'video/mp4,*/*', ...(cookie ? { cookie } : {}) } });
      } catch { failed = 'NETWORK'; break; }
      if (res.status >= 300 && res.status < 400) {
        let next;
        try { next = new URL(res.headers.get('location'), url).href; } catch { failed = 'REDIRECT_INVALID'; break; }
        if (!allowedTikTokVideoHost(next)) { failed = 'REDIRECT_DENIED'; break; }
        url = next; res = null; continue;
      }
      break;
    }
    if (failed || !res) { reasons.push(failed || 'TOO_MANY_REDIRECTS'); continue; }
    if (!res.ok) { reasons.push('HTTP_' + res.status); continue; }
    let data;
    try { data = await bounded(res, maxBytes, 'VIDEO_SIZE_INVALID'); } catch (e) { reasons.push(e.code || 'READ'); continue; }
    if (data.length > 512 && new TextDecoder('latin1').decode(data.subarray(4, 8)) === 'ftyp') {
      return { data, mime: 'video/mp4', filename: 'NawDownloader-TikTok.mp4', sourceKind: 'tiktok-web-' + c.kind,
        quality: { height: c.height, formatId: 'web-' + c.kind + (c.codec ? '-' + c.codec : '') } };
    }
    reasons.push('NON_MP4');
  }
  throw new TikTokVideoError('TIKTOK_PLAYBACK_FETCH_FAILED', 'Không tải được nguồn phát TikTok (' + [...new Set(reasons)].join(',') + ').');
}
