// LockedIn server: serves the website in /public and a small /api/jobs endpoint for real job listings.
// No dependencies. Run with:  node server.js   (or: npm start)
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Load .env (optional, for Adzuna keys) without needing the dotenv package.
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const { handleJobs } = require('./server/jobsource');

const PUBLIC = path.join(__dirname, 'public');
const PORT = Number(process.env.PORT) || 3000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/jobs')) return handleJobs(req, res);

  let file;
  try {
    let urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (urlPath.endsWith('/')) urlPath += 'index.html';
    file = path.normalize(path.join(PUBLIC, urlPath));
  } catch {
    res.writeHead(400);
    return res.end('Bad request');
  }
  if (!file.startsWith(PUBLIC)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      return res.end('Not found');
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache', // always serve the latest code while developing
    });
    res.end(data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  🔒 LockedIn is running\n`);
  console.log(`  On this computer:  http://localhost:${PORT}`);
  // Show the Wi-Fi address so phones on the same network can open it.
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) console.log(`  On your phone:     http://${a.address}:${PORT}   (same Wi-Fi)`);
    }
  }
  const keys = process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY;
  console.log(`\n  Job feed: ${keys ? 'Adzuna (all careers) ✓' : 'Jobicy + Arbeitnow (add Adzuna keys in .env for every career)'}\n`);
});
