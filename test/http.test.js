// Unit tests for the shared HTTP helpers.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { safeUrl, rateLimiter } = require('../server/http');
const { extractJSON, TASKS } = require('../server/ai');
const { strip, FIELD_QUERY } = require('../server/jobsource');

test('safeUrl keeps http(s) links and blanks everything else', () => {
  assert.equal(safeUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
  assert.equal(safeUrl('http://example.com'), 'http://example.com/');
  for (const bad of ['javascript:alert(1)', 'data:text/html,hi', 'JaVaScRiPt:x', 'ftp://x', '', null, 'not a url']) assert.equal(safeUrl(bad), '');
});

test('rateLimiter allows `limit` calls per window, per client', () => {
  const limit = rateLimiter({ limit: 3, windowMs: 60000 });
  const a = { socket: { remoteAddress: '1.1.1.1' } };
  const b = { socket: { remoteAddress: '2.2.2.2' } };
  assert.deepEqual([limit(a).ok, limit(a).ok, limit(a).ok, limit(a).ok], [true, true, true, false]);
  assert.equal(limit(b).ok, true, 'another client has its own budget');
});

test('extractJSON finds the object inside prose or code fences', () => {
  assert.deepEqual(extractJSON('Sure! ```json\n{"a":1,"b":{"c":2}}\n``` hope that helps'), { a: 1, b: { c: 2 } });
  assert.throws(() => extractJSON('no json here'));
});

test('every AI task builds a prompt from empty input without crashing', () => {
  for (const [name, def] of Object.entries(TASKS)) {
    const prompt = def.prompt({});
    assert.equal(typeof prompt, 'string', name);
    assert.match(prompt, /JSON/, `${name} asks for JSON`);
    assert.ok(def.max > 0, `${name} has a token budget`);
  }
});

test('strip turns job-board HTML into short plain text', () => {
  assert.equal(strip('<p>Hello&nbsp;<b>world</b> &amp; friends</p>'), 'Hello world & friends');
  assert.equal(strip('x'.repeat(2000)).length, 700);
  assert.deepEqual(Object.keys(FIELD_QUERY).sort(), ['business', 'creative', 'health', 'tech', 'trades']);
});
