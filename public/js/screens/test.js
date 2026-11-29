// Step 1 of 3: a written proficiency test, written by AI for the exact skills the employer asked for.
import { ai, aiBadge } from '../ai.js';
import { FALLBACK } from '../ai-fallback.js';
import { mascot } from '../mascot.js';
import { play } from '../sfx.js';
import { completeTest, getBiz, getRole } from '../store.js';
import { esc, burst, toast } from '../ui.js';

const valid = (q) => q && q.q && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length;

export async function openTest(app) {
  const role = getRole(app.roleId);
  const biz = getBiz(app.bizId);
  const root = document.getElementById('overlay');
  const el = document.createElement('div');
  el.className = 'fullscreen';
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));

  el.innerHTML = `<div class="fs-center">${mascot('think', 120, 'bob')}<h2 class="h1 mt16">Writing your test…</h2>
    <p class="dim">AI is building questions for <b>${esc(role.title)}</b> at ${esc(biz.name)}, based on exactly the skills they need.</p></div>`;

  const res = await ai('test', { title: role.title, skills: role.skills });
  let qs = (res.questions || []).filter(valid).slice(0, 5);
  if (qs.length < 3) qs = FALLBACK.test({ skills: role.skills }).questions;

  const total = qs.length;
  const picks = Array(total).fill(null);
  let i = 0;
  const started = Date.now();
  const LIMIT = 10 * 60 * 1000;
  let timer;

  const close = () => {
    clearInterval(timer);
    el.classList.remove('in');
    setTimeout(() => el.remove(), 250);
  };

  function header() {
    return `<div class="fs-top">
      <div><div class="label">Step 1 of 3 · Written test ${aiBadge(res)}</div><b>${esc(role.title)} · ${esc(biz.name)}</b></div>
      <div class="row gap12"><span class="pill" id="t-timer">10:00</span><button class="pill fx" data-x>✕</button></div>
    </div>
    <div class="dots">${qs.map((_, n) => `<i class="${n < i ? 'done' : n === i ? 'now' : ''}"></i>`).join('')}</div>`;
  }

  function question() {
    const q = qs[i];
    el.innerHTML = `<div class="fs-body">${header()}
      <div class="card test-card">
        <div class="row between"><span class="tag">${esc(q.skill || 'General')}</span><span class="dim small">Question ${i + 1} of ${total}</span></div>
        <h2 class="h2 mt12" style="font-size:21px;line-height:1.35">${esc(q.q)}</h2>
        ${q.code ? `<pre class="code">${esc(q.code)}</pre>` : ''}
        <div class="options">${q.options
          .map((o, n) => `<button class="option fx soft ${picks[i] === n ? 'on' : ''}" data-pick="${n}"><span class="letter">${'ABCD'[n]}</span>${esc(o)}</button>`)
          .join('')}</div>
        <div class="row between mt16">
          <button class="btn ghost fx" style="width:auto" data-prev ${i === 0 ? 'disabled' : ''}>← Back</button>
          <button class="btn fx" style="width:auto;padding:13px 28px" data-next ${picks[i] === null ? 'disabled' : ''}>${i === total - 1 ? 'Submit test' : 'Next →'}</button>
        </div>
      </div></div>`;
  }

  function results() {
    clearInterval(timer);
    const correct = qs.filter((q, n) => picks[n] === q.answer).length;
    const score = Math.round((correct / total) * 100);
    play(score >= 60 ? 'level' : 'check');
    el.innerHTML = `<div class="fs-body">
      <div class="fs-center" style="padding-top:20px">
        ${mascot(score >= 60 ? 'cheer' : 'happy', 110, 'bounce')}
        <div class="score-big" style="--c:${score >= 75 ? 'var(--lime)' : score >= 55 ? 'var(--warn)' : 'var(--bad)'}">${score}</div>
        <h2 class="h1">${correct}/${total} correct</h2>
        <p class="dim">${score >= 75 ? 'Excellent. That’s a strong signal for the employer.' : score >= 55 ? 'Solid work. Next up: the AI video interview.' : 'Good effort. Your daily grind will push these numbers up.'}</p>
      </div>
      <div class="card">
        <div class="label">Review</div>
        ${qs
          .map(
            (q, n) => `<div class="review-row ${picks[n] === q.answer ? 'ok' : 'bad'}"><span>${picks[n] === q.answer ? '✓' : '✕'}</span>
            <div><b>${esc(q.q)}</b><div class="dim small mt4">${esc(q.options[q.answer])} · ${esc(q.explain || '')}</div></div></div>`
          )
          .join('')}
      </div>
      <button class="btn fx" data-done style="max-width:420px;margin:20px auto 40px">Continue to step 2 · AI interview →</button>
    </div>`;
    el.querySelector('[data-done]').addEventListener('click', () => {
      completeTest(app.id, { score, correct, total });
      toast(`📝 Test submitted · ${score}%`);
      close();
    });
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]')) return confirm('Leave the test? Your progress won’t be saved.') && close();
    const pickBtn = e.target.closest('[data-pick]');
    if (pickBtn) {
      picks[i] = Number(pickBtn.dataset.pick);
      play('tap');
      el.querySelectorAll('[data-pick]').forEach((b) => b.classList.toggle('on', b === pickBtn));
      el.querySelector('[data-next]').disabled = false;
      return;
    }
    if (e.target.closest('[data-prev]') && i > 0) {
      i--;
      return question();
    }
    const next = e.target.closest('[data-next]');
    if (next && picks[i] !== null) {
      burst(next);
      play('check');
      if (i === total - 1) return results();
      i++;
      question();
    }
  });

  question();
  timer = setInterval(() => {
    const left = Math.max(0, LIMIT - (Date.now() - started));
    const t = el.querySelector('#t-timer');
    if (t) t.textContent = `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`;
    if (left === 0) results();
  }, 500);
}
