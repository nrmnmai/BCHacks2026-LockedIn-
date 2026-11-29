// Optional: a photoreal, real-time AI interviewer via Tavus (https://tavus.io).
// Set TAVUS_API_KEY and TAVUS_FACE_ID in .env. Without them, LockedIn uses its built-in interviewer.
const { readBody, send, rateLimiter } = require('./http');

// Each conversation costs Tavus minutes, so starts are limited per client.
const limit = rateLimiter({ limit: 5, windowMs: 10 * 60 * 1000 });
const clean = (s, max) => String(s ?? '').replace(/[\r\n]+/g, ' ').slice(0, max);

const configured = () => !!(process.env.TAVUS_API_KEY && (process.env.TAVUS_FACE_ID || process.env.TAVUS_PAL_ID));

/** POST to the Tavus API (15 s timeout) and return the parsed JSON, or throw with Tavus's message. */
async function tavus(path, body) {
  const r = await fetch(`https://tavusapi.com/v2${path}`, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: { 'x-api-key': process.env.TAVUS_API_KEY, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {}
  if (!r.ok) throw new Error(`Tavus ${r.status}: ${data.message || data.error || text.slice(0, 160)}`);
  return data;
}

/** POST /api/tavus/start { name, title, questions[] } -> { id, url } */
async function start(req, res) {
  if (!configured()) return send(res, 503, { error: 'Tavus not configured' });
  const rl = limit(req);
  if (!rl.ok) return send(res, 429, { error: 'Too many interviews started. Try again later.' }, { 'Retry-After': String(rl.retryAfter) });
  try {
    const body0 = await readBody(req, 20 * 1024);
    // Cap and flatten everything that goes into the interviewer's instructions.
    const i = { name: clean(body0.name, 60) || 'there', title: clean(body0.title, 100), questions: (Array.isArray(body0.questions) ? body0.questions : []).slice(0, 6).map((q) => clean(q, 300)) };
    const context =
      `You are Ava, a warm, professional interviewer for LockedIn. You are interviewing ${i.name} for the role "${i.title}". ` +
      `This step tests communication. Ask these questions one at a time, listen fully, and give a brief natural acknowledgement after each: ` +
      i.questions.map((q, n) => `(${n + 1}) ${q}`).join(' ') +
      ` After the last answer, thank them and say the results go straight to the employer. Keep it under 6 minutes.`;
    const body = {
      conversation_name: `LockedIn interview: ${i.name}`,
      conversational_context: context,
      custom_greeting: `Hi ${i.name}! I'm Ava, your LockedIn interviewer. Ready when you are.`,
      properties: { max_call_duration: 600, participant_left_timeout: 20 },
    };
    if (process.env.TAVUS_FACE_ID) body.face_id = process.env.TAVUS_FACE_ID;
    if (process.env.TAVUS_PAL_ID) body.pal_id = process.env.TAVUS_PAL_ID;
    let data;
    try {
      data = await tavus('/conversations', body);
    } catch (e) {
      // Older Tavus accounts use replica_id / persona_id instead of face_id / pal_id.
      if (!/40\d/.test(e.message)) throw e;
      const legacy = { ...body, replica_id: body.face_id, persona_id: body.pal_id };
      delete legacy.face_id;
      delete legacy.pal_id;
      data = await tavus('/conversations', legacy);
    }
    send(res, 200, { id: data.conversation_id, url: data.conversation_url || data.room_url });
  } catch (e) {
    if (e.status === 400 || e.status === 413) return send(res, e.status, { error: e.message });
    console.warn('[tavus]', e.message);
    send(res, 502, { error: 'Could not start the interviewer' });
  }
}

/** POST /api/tavus/end { id } */
async function end(req, res) {
  try {
    const { id } = await readBody(req, 4 * 1024);
    if (typeof id === 'string' && /^[\w-]{1,80}$/.test(id) && configured()) await tavus(`/conversations/${encodeURIComponent(id)}/end`);
    send(res, 200, { ok: true });
  } catch (e) {
    // Ending is best-effort: the browser has already left the call.
    console.warn('[tavus end]', e.message);
    send(res, 200, { ok: false });
  }
}

module.exports = { configured, start, end };
