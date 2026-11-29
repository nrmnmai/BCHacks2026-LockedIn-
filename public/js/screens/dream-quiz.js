// "Design my dream job": a short full-screen quiz. Fixed questions + one follow-up the AI writes from your answers,
// then the AI designs the role from your answers, verified skills, location and work style.
import { ai, aiBadge } from '../ai.js';
import { FALLBACK } from '../ai-fallback.js';
import { mascot } from '../mascot.js';
import { play } from '../sfx.js';
import { state, updateSeeker } from '../store.js';
import { esc, burst } from '../ui.js';

// Each option can nudge the work-style sliders (1-5) so the quiz and the rest of the app agree.
export const QUESTIONS = [
  {
    id: 'drive',
    q: 'What gets you out of bed in the morning?',
    options: [
      { e: '🧩', t: 'Solving tricky problems' },
      { e: '🤝', t: 'Helping people directly' },
      { e: '🛠️', t: 'Building real things' },
      { e: '🎨', t: 'Creating and designing' },
      { e: '📣', t: 'Leading and persuading' },
      { e: '📚', t: 'Always learning something new' },
    ],
  },
  {
    id: 'where',
    q: 'Where do you do your best work?',
    options: [
      { e: '👥', t: 'A buzzing team space', traits: { Collaboration: 5 } },
      { e: '🏠', t: 'Quiet focus, from home', traits: { Collaboration: 2 } },
      { e: '🌲', t: 'On the move or outdoors', traits: { Collaboration: 3 } },
      { e: '🔬', t: 'Hands-on: workshop, lab or site', traits: { Collaboration: 3 } },
      { e: '🔀', t: 'A mix of everything', traits: { Collaboration: 4 } },
    ],
  },
  {
    id: 'size',
    q: 'Pick your kind of company.',
    options: [
      { e: '🚀', t: 'Tiny startup, wear every hat' },
      { e: '🏡', t: 'Mid-size, everyone knows your name' },
      { e: '🏢', t: 'Big company, clear ladder' },
      { e: '🧑‍💻', t: 'Solo: freelance or my own thing' },
    ],
  },
  {
    id: 'matters',
    q: 'What matters most? Pick up to 2.',
    multi: 2,
    options: [
      { e: '💰', t: 'Great pay' },
      { e: '🌍', t: 'Making an impact' },
      { e: '🛡️', t: 'Stability' },
      { e: '🕒', t: 'Flexible hours' },
      { e: '📈', t: 'Growing fast' },
      { e: '🎉', t: 'Fun people' },
    ],
  },
  {
    id: 'pace',
    q: 'Your ideal pace?',
    options: [
      { e: '🐢', t: 'Steady and predictable', traits: { Pace: 2 } },
      { e: '🏃', t: 'Sprints, then breathers', traits: { Pace: 4 } },
      { e: '⚡', t: 'Fast. Chaos is fun', traits: { Pace: 5 } },
    ],
  },
  {
    id: 'boss',
    q: 'How do you like to be managed?',
    options: [
      { e: '📋', t: 'Tell me exactly what good looks like', traits: { Structure: 5, Independence: 2 } },
      { e: '🎯', t: 'Give me the goal, I’ll find the way', traits: { Structure: 3, Independence: 4 } },
      { e: '🧭', t: 'Hand me a messy problem and trust me', traits: { Structure: 1, Independence: 5 } },
    ],
  },
  {
    id: 'future',
    q: 'Five years from now, you are…',
    options: [
      { e: '🧠', t: 'The go-to expert in my craft' },
      { e: '👑', t: 'Leading a team' },
      { e: '🏗️', t: 'Running my own thing' },
      { e: '⚖️', t: 'Doing great work AND having a life' },
    ],
  },
];

export function openDreamQuiz(onDone) {
  const p = state.seeker;
  const root = document.getElementById('overlay');
  const el = document.createElement('div');
  el.className = 'fullscreen';
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));

  const picks = {}; // id -> [option index]
  let follow = null; // AI follow-up question { question, options: [{e,t}] }
  let followPick = null;
  let freeText = '';
  let moving = false;
  let i = -1; // -1 intro, 0..n-1 fixed, n = follow-up, n+1 = free text
  const N = QUESTIONS.length;
  const TOTAL = N + 2;

  const close = () => {
    el.classList.remove('in');
    setTimeout(() => el.remove(), 250);
  };

  const answers = () => [
    ...QUESTIONS.filter((q) => picks[q.id]?.length).map((q) => ({ q: q.q, a: picks[q.id].map((n) => q.options[n].t).join(' + ') })),
    ...(follow && followPick !== null ? [{ q: follow.question, a: follow.options[followPick].t }] : []),
    ...(freeText.trim() ? [{ q: 'Their perfect workday, in their words', a: freeText.trim() }] : []),
  ];

  const top = (sub) => `<div class="fs-top">
      <div><div class="label">✨ Dream job finder</div><b>${sub}</b></div>
      <button class="pill fx" data-x>✕</button></div>
    <div class="dots">${Array.from({ length: TOTAL }, (_, n) => `<i class="${n < i ? 'done' : n === i ? 'now' : ''}"></i>`).join('')}</div>`;

  const nav = (canNext, nextLabel = 'Next →') => `<div class="row between mt16">
      <button class="btn ghost fx" style="width:auto" data-prev>← Back</button>
      <button class="btn fx" style="width:auto;padding:13px 28px" data-next ${canNext ? '' : 'disabled'}>${nextLabel}</button></div>`;

  function intro() {
    el.innerHTML = `<div class="fs-center">${mascot('wink', 120, 'bob')}
      <h2 class="h1 mt16">Let’s find your dream job</h2>
      <p class="dim" style="max-width:460px">${TOTAL} quick questions about what you love, how you work, and where you’re headed.
      AI mixes your answers with your verified skills and location to design the role that fits you.</p>
      <button class="btn fx mt16" style="width:auto;padding:14px 34px" data-next>Let’s go →</button>
      <button class="dim mt12 fx" data-x>Maybe later</button></div>`;
  }

  function fixed() {
    const q = QUESTIONS[i];
    const sel = picks[q.id] || [];
    el.innerHTML = `<div class="fs-body">${top(`Question ${i + 1} of ${TOTAL}`)}
      <div class="card test-card">
        <h2 class="h2 quiz-q">${esc(q.q)}</h2>
        <div class="dq-grid">${q.options
          .map((o, n) => `<button class="dq-opt fx soft ${sel.includes(n) ? 'on' : ''}" data-pick="${n}"><span class="dq-e">${o.e}</span><span>${esc(o.t)}</span></button>`)
          .join('')}</div>
        ${nav(sel.length > 0)}
      </div></div>`;
  }

  async function followUp() {
    if (!follow) {
      el.innerHTML = `<div class="fs-body">${top(`Question ${i + 1} of ${TOTAL}`)}
        <div class="card test-card"><div class="row gap16">${mascot('think', 70, 'bob')}<div><div class="h2">Lockie is thinking of a follow-up…</div>
        <div class="dim">Based on what you’ve told me so far.</div></div></div></div></div>`;
      const res = await ai('dreamFollowUp', { field: p.field, answers: answers() });
      const ok = res && res.question && Array.isArray(res.options) && res.options.length >= 2;
      follow = ok ? { ...res, options: res.options.slice(0, 4).map((o) => ({ e: o.e || o.emoji || '✨', t: o.t || o.text || String(o) })) } : FALLBACK.dreamFollowUp({ answers: answers() });
      follow._badge = aiBadge(ok ? res : { _ai: false });
      if (i !== N) return; // they backed out while we were thinking
    }
    el.innerHTML = `<div class="fs-body">${top(`Question ${i + 1} of ${TOTAL}`)}
      <div class="card test-card">
        <div class="row gap8"><span class="tag lime">Follow-up, just for you</span>${follow._badge || ''}</div>
        <h2 class="h2 quiz-q mt12">${esc(follow.question)}</h2>
        <div class="dq-grid">${follow.options
          .map((o, n) => `<button class="dq-opt fx soft ${followPick === n ? 'on' : ''}" data-pick="${n}"><span class="dq-e">${esc(o.e)}</span><span>${esc(o.t)}</span></button>`)
          .join('')}</div>
        ${nav(followPick !== null)}
      </div></div>`;
  }

  function free() {
    el.innerHTML = `<div class="fs-body">${top(`Last one! ${TOTAL} of ${TOTAL}`)}
      <div class="card test-card">
        <h2 class="h2 quiz-q">Describe your perfect workday <span class="dim" style="font-weight:600">(optional)</span></h2>
        <p class="dim mt4">Anything goes: what you’d be doing, who with, what you’d be proud of at 5pm.</p>
        <textarea class="input mt12" id="dq-free" rows="4" placeholder="e.g. Pairing with a designer in the morning, shipping a feature users actually asked for, home by 5 for climbing.">${esc(freeText)}</textarea>
        ${nav(true, '✨ Design my dream job')}
      </div></div>`;
    const ta = el.querySelector('#dq-free');
    ta.oninput = () => (freeText = ta.value);
    ta.focus();
  }

  async function finish() {
    const steps = ['Reading your answers', 'Checking your verified skills', 'Matching against career paths', 'Designing your role'];
    el.innerHTML = `<div class="fs-center">${mascot('think', 120, 'bob')}<h2 class="h1 mt16">Designing your dream job…</h2>
      <div class="dq-steps mt16">${steps.map((s, n) => `<div class="dq-step" style="animation-delay:${n * 0.7}s">✓ ${s}</div>`).join('')}</div></div>`;
    // Work-style sliders follow your answers.
    const traits = { ...p.traits };
    QUESTIONS.forEach((q) => (picks[q.id] || []).forEach((n) => Object.assign(traits, q.options[n].traits || {})));
    const survey = answers();
    const input = { field: p.field, skills: p.skills, traits, city: p.city, km: p.km, remote: p.remote, headline: p.resume.headline, summary: p.resume.summary, target: p.target, survey };
    const [res] = await Promise.all([ai('dreamJob', input), new Promise((r) => setTimeout(r, 2600))]);
    updateSeeker({ traits, dreamJob: res, dreamSurvey: survey });
    play('level');
    close();
    onDone?.(res);
  }

  function show() {
    if (i < 0) return intro();
    if (i < N) return fixed();
    if (i === N) return followUp();
    return free();
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]')) return close();
    const pick = e.target.closest('[data-pick]');
    if (pick && !moving) {
      const n = Number(pick.dataset.pick);
      play('pop');
      if (i < N) {
        const q = QUESTIONS[i];
        const cur = picks[q.id] || [];
        if (q.multi) {
          picks[q.id] = cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n].slice(-q.multi);
          return show();
        }
        picks[q.id] = [n];
      } else followPick = n;
      burst(pick);
      // Single-choice questions move on by themselves after a beat.
      moving = true;
      setTimeout(() => {
        moving = false;
        i++;
        show();
      }, 260);
      return show();
    }
    if (e.target.closest('[data-prev]')) {
      i = Math.max(-1, i - 1);
      return show();
    }
    if (e.target.closest('[data-next]:not([disabled])')) {
      if (i === N + 1) return finish();
      i++;
      return show();
    }
  });

  show();
}
