// Small HTTP helpers shared by every API route: JSON bodies with a size cap, JSON replies,
// security headers, and a per-client rate limiter. No dependencies.

const MAX_BODY = 200 * 1024; // 200 KB is plenty for any request the app sends (an imported resume is ~12 KB of text)

/** Headers sent with every response: they block MIME sniffing, clickjacking and referrer leaks, and turn off
 *  features the app never uses. (Camera and microphone are left to the browser's own prompt, because the optional
 *  Tavus interviewer runs in a frame from another site and needs them.) */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), payment=(), usb=()',
};

/**
 * Read and parse a JSON request body.
 * Rejects with err.status = 413 if the body is over MAX_BODY, and 400 if it isn't valid JSON or isn't an object.
 */
function readBody(req, limit = MAX_BODY) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let done = false;
    const fail = (status, message) => {
      if (done) return;
      done = true;
      reject(Object.assign(new Error(message), { status }));
    };
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        fail(413, 'Request body too large');
        req.resume(); // drain the rest so the reply can still be sent
        return;
      }
      if (!done) chunks.push(chunk);
    });
    req.on('end', () => {
      if (done) return;
      const raw = Buffer.concat(chunks).toString('utf8');
      try {
        const body = raw ? JSON.parse(raw) : {};
        if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'Body must be a JSON object');
        done = true;
        resolve(body);
      } catch {
        fail(400, 'Invalid JSON');
      }
    });
    req.on('error', (e) => fail(400, e.message));
  });
}

/** Send a JSON reply with the security headers. */
function send(res, status, body, extraHeaders = {}) {
  if (res.headersSent) return;
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...extraHeaders });
  res.end(JSON.stringify(body));
}

/** The caller's IP address (first hop only; this server isn't meant to sit behind a trusted proxy chain). */
const clientIp = (req) => req.socket?.remoteAddress || 'unknown';

/**
 * Fixed-window rate limiter kept in memory: at most `limit` calls per `windowMs` per key.
 * Protects the AI key's quota from a runaway client or a stranger hammering the endpoint.
 * Returns a function (req) => { ok, retryAfter } (retryAfter in seconds).
 */
function rateLimiter({ limit, windowMs }) {
  const hits = new Map(); // key -> { count, resetAt }
  return (req) => {
    const key = clientIp(req);
    const now = Date.now();
    let h = hits.get(key);
    if (!h || now >= h.resetAt) {
      h = { count: 0, resetAt: now + windowMs };
      hits.set(key, h);
      // Keep the map small: forget windows that have expired.
      if (hits.size > 5000) for (const [k, v] of hits) if (now >= v.resetAt) hits.delete(k);
    }
    h.count++;
    return h.count <= limit ? { ok: true } : { ok: false, retryAfter: Math.ceil((h.resetAt - now) / 1000) };
  };
}

/** Only http(s) links may reach the page as an href; anything else (javascript:, data:) becomes ''. */
function safeUrl(u) {
  try {
    const url = new URL(String(u));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

module.exports = { MAX_BODY, SECURITY_HEADERS, readBody, send, clientIp, rateLimiter, safeUrl };
