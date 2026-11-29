// Server tests: static files, path traversal, HTTP methods, security headers, and the API routes' input checks.
// External APIs are never called: fetch is replaced with a fake, and the AI key is a dummy.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

process.env.GEMINI_API_KEY = 'test-key-not-real'; // makes the AI route "configured" so its input checks run
delete process.env.ANTHROPIC_API_KEY;

const realFetch = globalThis.fetch;
const { server, resolveStatic } = require('../server.js');

let base;
before(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => {
  globalThis.fetch = realFetch;
  server.close();
});

test('serves the app with security headers', async () => {
  const r = await realFetch(`${base}/`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/html/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.match(await r.text(), /LockedIn/);
});

test('path traversal cannot read files outside /public', async () => {
  for (const p of ['/../server.js', '/..%2fserver.js', '/%2e%2e/%2e%2e/etc/passwd', '/js/../../.env']) {
    const r = await realFetch(base + p);
    const body = await r.text();
    assert.ok([403, 404].includes(r.status), `${p} -> ${r.status}`);
    assert.doesNotMatch(body, /require\(|GEMINI_API_KEY/, `${p} leaked a server file`);
  }
});

test('a sibling folder whose name starts with "public" is rejected', () => {
  assert.equal(resolveStatic('/../public-secret/x.txt'), null);
  assert.equal(resolveStatic('/../../etc/passwd'), null);
  assert.equal(resolveStatic('/index.html'), path.join(__dirname, '..', 'public', 'index.html'));
});

test('wrong HTTP methods get 405, unknown API routes 404', async () => {
  assert.equal((await realFetch(`${base}/index.html`, { method: 'POST' })).status, 405);
  const r = await realFetch(`${base}/api/ai`); // GET on a POST-only route
  assert.equal(r.status, 405);
  assert.equal(r.headers.get('allow'), 'POST');
  assert.equal((await realFetch(`${base}/api/nope`)).status, 404);
});

test('/api/status reports which services are on', async () => {
  const body = await (await realFetch(`${base}/api/status`)).json();
  assert.deepEqual(Object.keys(body).sort(), ['ai', 'jobs', 'provider', 'tavus']);
  assert.equal(body.provider, 'gemini');
});

const postAI = (body, raw) =>
  realFetch(`${base}/api/ai`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: raw ?? JSON.stringify(body) });

test('/api/ai only runs whitelisted tasks', async () => {
  for (const task of ['constructor', '__proto__', 'toString', 'nope', 42]) {
    const r = await postAI({ task, input: {} });
    assert.equal(r.status, 400, `task ${task}`);
  }
});

test('/api/ai rejects bad JSON, non-object input and oversized bodies', async () => {
  assert.equal((await postAI(null, '{not json')).status, 400);
  assert.equal((await postAI({ task: 'test', input: 'a string' })).status, 400);
  const big = JSON.stringify({ task: 'test', input: { x: 'a'.repeat(250 * 1024) } });
  assert.equal((await postAI(null, big)).status, 413);
});

test('/api/ai returns the model JSON, and hides provider errors from the client', async () => {
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: '```json\n{"title":"QA Tester"}\n```' }] } }] }) });
  let r = await postAI({ task: 'soulSearch', input: { vision: 'someone careful' } });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { result: { title: 'QA Tester' }, provider: 'gemini' });

  globalThis.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'API key not valid: test-key-not-real' } }) });
  r = await postAI({ task: 'soulSearch', input: {} });
  assert.equal(r.status, 502);
  assert.doesNotMatch(await r.text(), /test-key|API key/);
  globalThis.fetch = realFetch;
});

test('/api/jobs whitelists the field, strips HTML and drops unsafe links', async () => {
  globalThis.fetch = async (url) => ({
    ok: true,
    json: async () =>
      String(url).includes('jobicy')
        ? {
            jobs: [
              { id: 1, jobTitle: '<b>Backend</b> Developer', companyName: 'Acme', url: 'https://acme.example/jobs/1', jobDescription: '<p>Build APIs &amp; more</p>' },
              { id: 2, jobTitle: 'Evil', companyName: 'X', url: 'javascript:alert(1)' },
            ],
          }
        : { data: [] },
  });
  const r = await realFetch(`${base}/api/jobs?field=../../etc&page=999999`);
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.jobs.length, 1, 'the javascript: listing is dropped');
  assert.equal(body.jobs[0].title, 'Backend Developer');
  assert.equal(body.jobs[0].description, 'Build APIs & more');
  assert.equal(body.jobs[0].field, 'tech', 'unknown field falls back to tech');
  globalThis.fetch = realFetch;
});

test('/api/ai is rate limited per client', async () => {
  let last;
  for (let i = 0; i < 45; i++) last = await postAI({ task: 'nope', input: {} });
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers.get('retry-after')) > 0);
});
