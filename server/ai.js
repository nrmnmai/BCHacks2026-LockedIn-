// LockedIn's AI features, powered by Google Gemini or Claude. API keys stay on the server (.env), never in the browser.
// Pick a provider with AI_PROVIDER=claude|gemini, or just set one key and it's used automatically.
//
// How it works:
//   - The browser POSTs { task, input } to /api/ai. `task` must be one of the names in TASKS below (a whitelist).
//   - Each task turns `input` into one prompt and asks for a single JSON object in a fixed shape.
//   - The browser has a built-in version of every task (public/js/ai-fallback.js) and merges it under the AI's reply,
//     so a missing key, a timeout or a malformed answer never breaks the app.
//
// Safety: user text is only ever placed inside prompts (never executed), the reply must parse as JSON, and the
// browser escapes every string before showing it. Calls are rate limited per client to protect the key's quota.

const { readBody, send, rateLimiter } = require('./http');

const SKILLS = ['Communication', 'Problem Solving', 'Customer Service', 'Sales', 'Patient Care', 'Project Management', 'Data Analysis', 'Coding', 'Design', 'Writing', 'Leadership', 'Safety & Trades'];
const TRAITS = 'Collaboration (1 solo … 5 team on everything), Independence (1 clear direction … 5 give me the problem), Pace (1 steady … 5 fast), Structure (1 figure it out … 5 process)';

const TASKS = {
  soulSearch: {
    max: 900,
    prompt: (i) => `An employer described the person they want to hire. Turn it into an ideal candidate profile.
Employer vision: """${i.vision}"""
Company industry: ${i.field}. Location: ${i.city}.
Skills must come only from this list, with a required level 1-5: ${SKILLS.join(', ')}. Pick 3 to 5 skills.
Traits (1-5 each): ${TRAITS}.
Return JSON: {"title": string job title, "summary": one sentence describing the role, "skills": {skill: level}, "traits": {"Collaboration":n,"Independence":n,"Pace":n,"Structure":n}, "remoteOk": boolean, "persona": two sentences describing the perfect person, written warmly}`,
  },
  dreamJob: {
    max: 900,
    prompt: (i) => `Design this job seeker's realistic dream job, based on their profile and especially their quiz answers ("survey").
Profile: ${JSON.stringify(i)}
Give a specific, real job title (not a generic level), ambitious but reachable from their skills.
Skills use a 1-5 scale. Only use these skill names: ${SKILLS.join(', ')}.
Return JSON: {"title": string, "companyType": short phrase, "pitch": 2 sentences in second person, "dayInLife": [3 short strings], "whyYou": [3 short strings tied to their actual skills/traits], "fromSurvey": [2-3 short strings, each linking one of their quiz answers to this job], "skillsToBuild": [{"skill": name, "level": target 1-5}] (1-3 items), "where": short location phrase respecting their city/radius/remote, "pay": typical pay range in CAD}`,
  },
  dreamFollowUp: {
    max: 400,
    prompt: (i) => `A job seeker (field: ${i.field}) is taking a quick quiz to find their dream job. Their answers so far:
${JSON.stringify(i.answers)}
Write ONE follow-up multiple-choice question that digs into the most interesting or ambiguous thing in their answers, to pin down their ideal role. Friendly, under 14 words.
Return JSON: {"question": string, "options": [{"e": one emoji, "t": answer under 8 words}] (exactly 4)}`,
  },
  test: {
    max: 2500,
    prompt: (i) => `Write a short written proficiency test for the role "${i.title}". Required skills and levels (1-5): ${JSON.stringify(i.skills)}.
Write 5 multiple-choice questions that test real, practical ability in those skills (scenario-based, not trivia), harder for higher levels. Each has 4 options and exactly one correct answer. Optional "code" field only for coding/data questions (keep under 8 lines).
Return JSON: {"questions": [{"skill": name, "q": question, "code": string or "", "options": [4 strings], "answer": index 0-3, "explain": one sentence}]}`,
  },
  interviewQuestions: {
    max: 700,
    prompt: (i) =>
      i.mode === 'culture'
        ? `You are ${i.manager}, hiring manager at ${i.company}. Write a friendly final culture-fit interview for ${i.name} for the role "${i.title}". Team culture: ${JSON.stringify(i.traits)}.
Return JSON: {"greeting": 1-2 spoken sentences, "questions": [3 open questions about values, teamwork, work style], "closing": 1 spoken sentence}`
        : `You are Ava, a warm, professional AI interviewer for LockedIn. Write a short video interview that tests communication for ${i.name}, applying to "${i.title}" (skills: ${Object.keys(i.skills || {}).join(', ')}).
Return JSON: {"greeting": 1-2 spoken sentences, "questions": [3 open questions; one about explaining something complex, one about a conflict or challenge, one role-specific], "closing": 1 spoken sentence}`,
  },
  interviewAck: {
    max: 200,
    prompt: (i) => `You are a friendly interviewer. The candidate answered.
Question: ${i.question}
Answer: ${i.answer}
Reply with one short, natural spoken acknowledgement (max 20 words) that references something specific they said. Do not ask a new question.
Return JSON: {"reply": string}`,
  },
  interviewScore: {
    max: 700,
    prompt: (i) => `Score this ${i.mode === 'culture' ? 'culture-fit' : 'communication'} interview for "${i.title}" fairly. Transcribed answers may contain speech-to-text errors; don't penalize those.
${JSON.stringify(i.qa)}
Return JSON: {"score": 0-100 overall, "clarity": 0-100, "structure": 0-100, "confidence": 0-100, "feedback": 2 sentences of specific, kind feedback, "highlight": one short quote or paraphrase of their best moment}`,
  },
  resumeReview: {
    max: 1200,
    prompt: (i) => `Review this resume like a sharp, kind career coach. Connect advice to their career path on LockedIn.
Resume: ${JSON.stringify(i.resume)}
Field: ${i.field}. Verified skill levels (1-5, earned through daily practice): ${JSON.stringify(i.skills)}.
Current career stage: ${i.stage}. Long-term goal: ${i.target}. Skill gaps to the goal: ${JSON.stringify(i.gaps)}.
Return JSON: {"score": 0-100, "summary": one sentence verdict, "strengths": [2-3 strings], "improvements": [{"issue": string, "fix": concrete rewrite or action}] (3 items), "careerLinks": [{"text": how this connects to reaching their goal, "goal": a short goal they could add}] (2 items)}`,
  },
  resumeParse: {
    max: 1600,
    prompt: (i) => `Extract this resume into structured fields. Copy the person's own wording; fix only obvious extraction glitches (broken lines, stray symbols). Don't invent anything.
Resume text:
"""${String(i.text || '').slice(0, 12000)}"""
Return JSON: {"name": string or "", "headline": a short professional headline (their title line, or write one from their latest role, max 70 chars), "summary": their summary/profile paragraph or "" if none, "education": main education as one line e.g. "BSc Computer Science, UBC (2024)" or "", "experience": [{"title": string, "company": string, "years": e.g. "2022–2024" or "2023–now", "bullets": [strings, max 4, each one result or duty]}] (most recent first, max 5)}`,
  },
  jobAgent: {
    max: 1500,
    prompt: (i) => `You are Lockie, the job-search agent inside LockedIn. Pick the jobs this person has the best REAL chance of getting that also match what they asked for.
What they asked for: """${String(i.goal || 'Jobs I have the best chance of getting').slice(0, 500)}"""
Their profile: ${JSON.stringify(i.profile)}
Candidate jobs (fit = skill match 0-100, chance = our first estimate): ${JSON.stringify(i.candidates)}
Rules: use only ids from the list. Be realistic: senior/lead roles are long shots for juniors; entry-level and LockedIn roles (they reply to everyone, 3 short steps) are better odds. Respect what they asked for (remote, location, specialty, pay, level). Never invent facts about a job.
Return JSON: {"summary": one friendly sentence about what you found, "picks": [{"id": string, "chance": 0-100, "why": one sentence, max 22 words, "tip": one concrete action that raises their odds, max 18 words}] (5 to 8 items, best first)}`,
  },
  applyPacket: {
    max: 1000,
    prompt: (i) => `Write a short job application for this person. Use only facts from their profile; never invent experience, employers, numbers or degrees.
Job: ${JSON.stringify(i.job)}
Person: ${JSON.stringify(i.person)}
Return JSON: {"coverNote": 110-160 words, first person, warm and specific to this job, ready to paste (no placeholders, sign with their first name), "highlights": [3 short lines from their real background to put first on their resume for this job], "questions": [2 interview questions they should prepare for]}`,
  },
  rankNotes: {
    max: 900,
    prompt: (i) => `You rank candidates for "${i.title}". Scores are 0-100: test (proficiency), interview (communication), fit (skills + culture).
${JSON.stringify(i.candidates)}
Write one short note per candidate (max 18 words) saying why they rank where they do.
Return JSON: {"notes": {candidateId: note}}`,
  },
};

const MODEL = () => process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
const SYSTEM = 'You power LockedIn, a modern hiring and career app. Reply with a single valid JSON object only: no markdown, no prose.';

/** Which AI is active: 'claude', 'gemini', or null. */
function provider() {
  const want = (process.env.AI_PROVIDER || '').toLowerCase();
  const claude = !!process.env.ANTHROPIC_API_KEY;
  const gemini = !!process.env.GEMINI_API_KEY;
  if (want === 'gemini' && gemini) return 'gemini';
  if (want === 'claude' && claude) return 'claude';
  return claude ? 'claude' : gemini ? 'gemini' : null;
}

// Gemini model names change over time; try these in order until one exists.
const GEMINI_MODELS = () => [process.env.GEMINI_MODEL, 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-latest'].filter(Boolean);

async function callGemini(prompt, maxTokens, signal) {
  let lastErr;
  for (const model of GEMINI_MODELS()) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      signal,
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: maxTokens * 2 + 512, responseMimeType: 'application/json', temperature: 0.7 },
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (r.status === 404) {
      lastErr = new Error(`Gemini model ${model} not found`);
      continue; // try the next model name
    }
    if (!r.ok) throw new Error(`Gemini ${r.status}: ${data?.error?.message || 'error'}`);
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.map((p) => p.text || '').join('');
    if (!text) throw new Error(`Gemini returned no text (${data?.candidates?.[0]?.finishReason || 'unknown'})`);
    return text;
  }
  throw lastErr || new Error('No Gemini model available');
}

async function callClaude(prompt, maxTokens, signal) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: {
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': process.env.ANTHROPIC_VERSION || '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ model: MODEL(), max_tokens: maxTokens, system: SYSTEM, messages: [{ role: 'user', content: prompt }] }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(`Claude ${r.status}: ${data?.error?.message || 'error'}`);
  return (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
}

/** Pull the first {...} object out of a model reply (models sometimes wrap JSON in prose or code fences). */
function extractJSON(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('No JSON in reply');
  return JSON.parse(text.slice(start, end + 1));
}

/** Run one AI task: build its prompt, call the active provider (45 s timeout), parse the JSON reply. */
async function runTask(task, input) {
  const p = provider();
  if (!p) throw Object.assign(new Error('No AI key in .env'), { code: 'nokey' });
  // Object.hasOwn, not TASKS[task]: names like "constructor" or "__proto__" must not resolve to anything.
  const def = typeof task === 'string' && Object.hasOwn(TASKS, task) ? TASKS[task] : null;
  if (!def) throw Object.assign(new Error(`Unknown task ${String(task).slice(0, 40)}`), { status: 400 });
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 45000);
  try {
    const prompt = def.prompt(input || {});
    const text = p === 'gemini' ? await callGemini(prompt, def.max, ctl.signal) : await callClaude(prompt, def.max, ctl.signal);
    return { result: extractJSON(text), provider: p };
  } finally {
    clearTimeout(timer);
  }
}

// Generous for a person using the app (an AI interview makes ~8 calls), tight enough to stop abuse of the key.
const limit = rateLimiter({ limit: 40, windowMs: 60 * 1000 });

/** POST /api/ai  { task, input } -> { result } */
async function handleAI(req, res) {
  const rl = limit(req);
  if (!rl.ok) return send(res, 429, { error: 'Too many AI requests. Try again in a moment.' }, { 'Retry-After': String(rl.retryAfter) });
  try {
    const { task, input } = await readBody(req);
    if (input !== undefined && (typeof input !== 'object' || input === null || Array.isArray(input))) {
      return send(res, 400, { error: 'input must be an object' });
    }
    const { result, provider: used } = await runTask(task, input);
    send(res, 200, { result, provider: used });
  } catch (e) {
    if (e.code === 'nokey') return send(res, 503, { error: 'AI is not configured' });
    if (e.status === 400 || e.status === 413) return send(res, e.status, { error: e.message });
    // Upstream/provider errors are logged here but not echoed, so nothing about the key or provider leaks to clients.
    console.warn('[ai]', timedOut(e), e.message);
    send(res, 502, { error: 'AI request failed' });
  }
}

const timedOut = (e) => (e.name === 'AbortError' ? '(timed out)' : '');

module.exports = { handleAI, runTask, extractJSON, provider, TASKS };
