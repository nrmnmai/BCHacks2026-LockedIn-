// LockedIn server. It does two jobs:
//   1. Serves the web app in /public (plain HTML, CSS and JavaScript, no build step).
//   2. Runs a few small JSON API routes that need secrets or would hit CORS in the browser:
//        GET  /api/status        which optional services are switched on
//        GET  /api/jobs          real job listings (proxied, normalised and cached)
//        POST /api/ai            every AI feature (Gemini or Claude), keys stay on the server
//        POST /api/tavus/start   optional photoreal AI interviewer
//        POST /api/tavus/end
// No dependencies: run with  node server.js  (or  npm start).  Tests:  npm test

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

loadEnv(path.join(__dirname, '.env'));

const { handleJobs } = require('./server/jobsource');
const { handleAI, provider } = require('./server/ai');
const tavus = require('./server/tavus');
const { send, SECURITY_HEADERS } = require('./server/http');

const PUBLIC = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0'; // 0.0.0.0 so a phone on the same Wi-Fi can open it

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** API routes: "METHOD /path" -> handler(req, res). Anything else is a static file. */
const ROUTES = {
  'GET /api/status': (req, res) => send(res, 200, { ai: !!provider(), provider: provider(), tavus: tavus.configured(), jobs: true }),
  'GET /api/jobs': handleJobs,
  'POST /api/ai': handleAI,
  'POST /api/tavus/start': tavus.start,
  'POST /api/tavus/end': tavus.end,
};

/** Read .env into process.env (without the dotenv package). Real environment variables win. */
function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

/**
 * Map a URL path to a file inside /public, or return null if it would escape the folder.
 * (Checks against PUBLIC + separator, so a sibling folder like "/public-secret" can't slip through.)
 */
function resolveStatic(urlPath) {
  if (urlPath.endsWith('/')) urlPath += 'index.html';
  const file = path.normalize(path.join(PUBLIC, urlPath));
  return file === PUBLIC || file.startsWith(PUBLIC + path.sep) ? file : null;
}

function serveStatic(req, res, pathname) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', ...SECURITY_HEADERS });
    return res.end();
  }
  let urlPath;
  try {
    urlPath = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, SECURITY_HEADERS);
    return res.end('Bad request');
  }
  const file = resolveStatic(urlPath);
  if (!file) {
    res.writeHead(403, SECURITY_HEADERS);
    return res.end('Forbidden');
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache', // always revalidate, so a refresh picks up new code
      ...SECURITY_HEADERS,
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer(async (req, res) => {
  let pathname;
  try {
    pathname = new URL(req.url, 'http://localhost').pathname;
  } catch {
    res.writeHead(400, SECURITY_HEADERS);
    return res.end('Bad request');
  }

  if (pathname.startsWith('/api/')) {
    const route = ROUTES[`${req.method} ${pathname}`];
    if (!route) {
      const allowed = Object.keys(ROUTES).filter((k) => k.endsWith(` ${pathname}`)).map((k) => k.split(' ')[0]);
      return allowed.length ? send(res, 405, { error: 'Method not allowed' }, { Allow: allowed.join(', ') }) : send(res, 404, { error: 'Not found' });
    }
    try {
      return await route(req, res);
    } catch (e) {
      // Last-resort guard: a bug in one route must never crash the server.
      console.error(`[${pathname}]`, e);
      return send(res, 500, { error: 'Server error' });
    }
  }

  serveStatic(req, res, pathname);
});

// Only start listening when run directly (tests import this file without opening a port).
if (require.main === module) {
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
      console.error(`\n  Port ${PORT} is already in use. Close the other server, or run with a different port:  PORT=3001 node server.js\n`);
      process.exit(1);
    }
    throw e;
  });
  server.listen(PORT, HOST, printBanner);
}

function printBanner() {
  console.log(`\n  🔒 LockedIn is running\n`);
  console.log(`  On this computer:  http://localhost:${PORT}`);
  // Show the Wi-Fi address so phones on the same network can open it.
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  On your phone:     http://${a.address}:${PORT}   (same Wi-Fi)`);
    }
  }
  const keys = process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY;
  console.log(`\n  Job feed:        ${keys ? 'Adzuna (all careers) ✓' : 'Jobicy + Arbeitnow (free, no key needed)'}`);
  const ai = provider();
  console.log(`  AI:              ${ai ? `${ai === 'gemini' ? 'Google Gemini' : 'Claude'} ✓` : 'off: add GEMINI_API_KEY or ANTHROPIC_API_KEY to .env (built-in fallbacks in use)'}`);
  console.log(`  AI interviewer:  ${tavus.configured() ? 'Tavus real-time AI human ✓' : 'built-in (add TAVUS_API_KEY + TAVUS_FACE_ID for a photoreal one)'}\n`);
}

module.exports = { server, resolveStatic, ROUTES };
