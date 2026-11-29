// Step 2 of 3 (and the final culture interview): an AI video interview.
// Built-in: an AI interviewer that talks (speech synthesis), listens (speech recognition or typing), with your facecam.
// Tavus (optional): a photoreal real-time AI human in the same screen, when TAVUS keys are set on the server.
import { ai, aiBadge, serverStatus } from '../ai.js';
import { mascot } from '../mascot.js';
import { INTERVIEWER } from '../people.js';
import { play } from '../sfx.js';
import { completeFinal, completeInterview, getBiz, getRole, state } from '../store.js';
import { esc, safeUrl, avatar, toast } from '../ui.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function pickVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  const en = voices.filter((v) => /^en/i.test(v.lang));
  return (
    en.find((v) => /natural|neural|aria|jenny|samantha|google us english|zira/i.test(v.name)) || en.find((v) => /female/i.test(v.name)) || en[0] || null
  );
}

/**
 * mode: 'comms' (step 2, communication) or 'culture' (step 3, final).
 */
export async function openInterview(app, mode = 'comms') {
  const role = getRole(app.roleId);
  const biz = getBiz(app.bizId);
  const me = state.seeker;
  const host = mode === 'culture' ? { name: biz.manager?.name || 'Hiring Manager', title: `${biz.manager?.role || 'Hiring manager'} · ${biz.name}`, photo: biz.manager?.photo } : INTERVIEWER;
  const status = await serverStatus();

  const root = document.getElementById('overlay');
  const el = document.createElement('div');
  el.className = 'fullscreen interview';
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));

  let stream = null;
  let rec = null;
  let closed = false;
  let tavusId = null;

  const cleanup = () => {
    closed = true;
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    try {
      rec?.abort();
    } catch {}
    stream?.getTracks().forEach((t) => t.stop());
    if (tavusId) fetch('/api/tavus/end', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: tavusId }) });
  };
  const close = () => {
    cleanup();
    el.classList.remove('in');
    setTimeout(() => el.remove(), 250);
  };

  el.innerHTML = `<div class="fs-center">${mascot('think', 110, 'bob')}<h2 class="h1 mt16">Preparing your interview…</h2><p class="dim">Tailoring questions to ${esc(role.title)}.</p></div>`;
  const script = await ai('interviewQuestions', {
    mode,
    name: me.name,
    title: role.title,
    skills: role.skills,
    manager: host.name,
    company: biz.name,
    traits: biz.traits,
  });
  const questions = (script.questions || []).filter((q) => typeof q === 'string' && q.trim()).slice(0, 3);

  // ---------------------------------------------------------------- lobby
  el.innerHTML = `<div class="fs-body">
    <div class="fs-top"><div><div class="label">${mode === 'culture' ? 'Step 3 of 3 · Final culture interview' : 'Step 2 of 3 · AI video interview'} ${aiBadge(script)}</div>
      <b>${esc(role.title)} · ${esc(biz.name)}</b></div><button class="pill fx" data-x>✕</button></div>
    <div class="lobby">
      <div class="card lobby-card">
        <div class="host-tile small">${avatar(host.photo, host.name, 96, 'ring')}<div><b>${esc(host.name)}</b><div class="dim">${esc(host.title)}</div></div></div>
        <h2 class="h2 mt16">${mode === 'culture' ? 'A relaxed chat about how you work' : 'Three questions about how you communicate'}</h2>
        <p class="dim mt4">About 5 minutes. Answer out loud like a real conversation${Recognition ? '' : ' (or type your answers)'}. No trick questions.</p>
        <ul class="checklist">
          <li id="chk-cam">📷 Camera <span class="dim">checking…</span></li>
          <li>🎙️ Microphone ${Recognition ? '<span class="dim">voice answers on</span>' : '<span class="dim">this browser can’t transcribe voice, so you’ll type</span>'}</li>
          <li>🔇 Find a quiet spot</li>
        </ul>
        ${
          mode === 'comms' && status.tavus
            ? `<label class="row gap8 mt12 tavus-toggle"><input type="checkbox" id="use-tavus" checked> Use the photoreal real-time AI human (Tavus)</label>`
            : ''
        }
        <button class="btn fx" data-start>Start interview</button>
      </div>
      <div class="selfie-wrap"><video class="selfie" autoplay muted playsinline></video><div class="selfie-off">${mascot('wink', 90)}<div class="dim small">Camera off</div></div></div>
    </div></div>`;

  const video = el.querySelector('video.selfie');
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: false });
    video.srcObject = stream;
    el.querySelector('.selfie-wrap').classList.add('live');
    el.querySelector('#chk-cam').innerHTML = '📷 Camera <span class="glow-lime">ready</span>';
  } catch {
    el.querySelector('#chk-cam').innerHTML = '📷 Camera <span class="dim">not available (that’s OK, you can still do the interview)</span>';
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]') && confirm('Leave the interview? Your answers won’t be saved.')) close();
  });

  await new Promise((resolve) => el.querySelector('[data-start]').addEventListener('click', resolve, { once: true }));
  if (closed) return;
  const useTavus = !!el.querySelector('#use-tavus')?.checked;

  // ---------------------------------------------------------------- room
  el.innerHTML = `<div class="room">
    <div class="room-top"><span class="rec">● REC</span><b>${esc(role.title)} · ${esc(biz.name)}</b><span class="pill" id="q-count">Intro</span><button class="pill fx" data-x>✕</button></div>
    <div class="room-main">
      <div class="host-stage" id="host">
        ${
          useTavus
            ? `<div class="tavus-loading">${mascot('think', 90, 'bob')}<div class="dim mt8">Connecting to your AI interviewer…</div></div>`
            : `<div class="host-photo">${avatar(host.photo, host.name, 220, 'host-av')}<div class="voice-ring"></div></div>
               <div class="wave">${'<i></i>'.repeat(9)}</div>`
        }
        <div class="host-name"><b>${esc(host.name)}</b> <span class="dim">${esc(host.title)}${useTavus ? ' · real-time AI human' : ' · AI interviewer'}</span></div>
        <div class="captions" id="captions"></div>
      </div>
      <div class="side">
        <div class="selfie-wrap small ${stream ? 'live' : ''}"><video class="selfie" autoplay muted playsinline></video><div class="selfie-off">${mascot('happy', 70)}</div></div>
        <div class="card answer-box">
          <div class="row between"><span class="label">Your answer</span><span class="mic-dot" id="mic">●</span></div>
          <textarea id="answer" class="input" placeholder="${Recognition ? 'Speak, and your words appear here. You can also type.' : 'Type your answer here…'}"></textarea>
          <button class="btn fx" id="done-btn" disabled>${useTavus ? 'End interview' : 'Done answering →'}</button>
        </div>
      </div>
    </div>
  </div>`;
  if (stream) el.querySelector('.room video.selfie').srcObject = stream;

  const captions = el.querySelector('#captions');
  const host$ = el.querySelector('#host');
  const answerBox = el.querySelector('#answer');
  const doneBtn = el.querySelector('#done-btn');
  const mic = el.querySelector('#mic');
  const qCount = el.querySelector('#q-count');
  const voice = pickVoice();

  function speak(text) {
    captions.textContent = text;
    captions.classList.add('show');
    host$.classList.add('speaking');
    return new Promise((resolve) => {
      const done = () => {
        host$.classList.remove('speaking');
        resolve();
      };
      if (!window.speechSynthesis || closed) return setTimeout(done, Math.min(7000, 900 + text.length * 45));
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.rate = 1.02;
      u.pitch = 1.05;
      u.onend = done;
      u.onerror = done;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      setTimeout(done, 1500 + text.length * 90); // safety net if onend never fires
    });
  }

  /** Listen until the user presses the button. Voice goes into the textbox; typing works too. */
  function listen(buttonLabel) {
    answerBox.value = '';
    doneBtn.textContent = buttonLabel;
    doneBtn.disabled = false;
    answerBox.focus({ preventScroll: true });
    let finalText = '';
    if (Recognition) {
      try {
        rec = new Recognition();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';
        rec.onresult = (ev) => {
          let interim = '';
          for (let k = ev.resultIndex; k < ev.results.length; k++) {
            const r = ev.results[k];
            if (r.isFinal) finalText += r[0].transcript + ' ';
            else interim += r[0].transcript;
          }
          answerBox.value = (finalText + interim).trim();
        };
        rec.onend = () => {
          if (!closed && mic.classList.contains('on')) {
            try {
              rec.start();
            } catch {}
          }
        };
        rec.start();
        mic.classList.add('on');
      } catch {
        mic.classList.remove('on');
      }
    }
    return new Promise((resolve) => {
      doneBtn.onclick = () => {
        mic.classList.remove('on');
        try {
          rec?.stop();
        } catch {}
        doneBtn.disabled = true;
        play('tap');
        resolve(answerBox.value.trim());
      };
    });
  }

  el.querySelector('.room [data-x]').addEventListener('click', () => confirm('Leave the interview? Your answers won’t be saved.') && close());

  const qa = [];
  if (useTavus) {
    // Photoreal interviewer runs the conversation; we transcribe your side locally for scoring.
    try {
      const r = await fetch('/api/tavus/start', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: me.name, title: role.title, questions }),
      });
      const data = await r.json();
      if (!r.ok || !data.url) throw new Error(data.error || 'no url');
      tavusId = data.id;
      host$.querySelector('.tavus-loading').outerHTML = `<iframe class="tavus" src="${esc(safeUrl(data.url))}" allow="camera; microphone; autoplay; display-capture; fullscreen"></iframe>`;
      qCount.textContent = 'Live';
      const transcript = await listen('End interview');
      qa.push({ q: `Full interview covering: ${questions.join(' | ')}`, a: transcript });
    } catch (err) {
      toast('Real-time AI human unavailable, switching to the built-in interviewer');
      host$.innerHTML = `<div class="host-photo">${avatar(host.photo, host.name, 220, 'host-av')}<div class="voice-ring"></div></div><div class="wave">${'<i></i>'.repeat(9)}</div>
        <div class="host-name"><b>${esc(host.name)}</b> <span class="dim">${esc(host.title)} · AI interviewer</span></div><div class="captions" id="captions"></div>`;
      return close(), openInterview(app, mode);
    }
  } else {
    await speak(script.greeting);
    for (let n = 0; n < questions.length && !closed; n++) {
      qCount.textContent = `Question ${n + 1} of ${questions.length}`;
      await speak(questions[n]);
      const answer = await listen(n === questions.length - 1 ? 'Finish interview →' : 'Done answering →');
      qa.push({ q: questions[n], a: answer });
      if (closed) return;
      captions.textContent = '…';
      const ack = await ai('interviewAck', { question: questions[n], answer });
      await speak(ack.reply);
    }
    if (closed) return;
    await speak(script.closing);
  }
  cleanup();

  // ---------------------------------------------------------------- scoring
  el.innerHTML = `<div class="fs-center">${mascot('think', 110, 'bob')}<h2 class="h1 mt16">Scoring your interview…</h2><p class="dim">Clarity, structure and confidence, ranked fairly against every candidate.</p></div>`;
  const score = await ai('interviewScore', { title: role.title, mode, qa });
  const s = Math.max(0, Math.min(100, Math.round(score.score || 0)));
  play(s >= 60 ? 'level' : 'check');
  el.innerHTML = `<div class="fs-body"><div class="fs-center" style="padding-top:24px">
      ${mascot(s >= 60 ? 'cheer' : 'happy', 110, 'bounce')}
      <div class="score-big" style="--c:${s >= 75 ? 'var(--lime)' : s >= 55 ? 'var(--warn)' : 'var(--bad)'}">${s}</div>
      <h2 class="h1">${mode === 'culture' ? 'Culture interview done' : 'Interview complete'} ${aiBadge(score)}</h2>
      <p class="dim" style="max-width:520px">${esc(score.feedback || '')}</p>
    </div>
    <div class="card" style="max-width:560px;margin:16px auto 0">
      ${['clarity', 'structure', 'confidence']
        .map((k) => `<div class="mt8"><div class="row between"><span style="text-transform:capitalize">${k}</span><b>${Math.round(score[k] || 0)}</b></div><div class="bar"><i style="width:${Math.round(score[k] || 0)}%;--c:var(--lime)"></i></div></div>`)
        .join('')}
      ${score.highlight ? `<p class="dim mt12">⭐ Best moment: “${esc(score.highlight)}”</p>` : ''}
    </div>
    <button class="btn fx" data-done style="max-width:420px;margin:20px auto 40px">${mode === 'culture' ? 'Send to the team →' : 'Submit to the employer →'}</button>
  </div>`;
  el.querySelector('[data-done]').addEventListener('click', () => {
    const result = { score: s, clarity: score.clarity, structure: score.structure, confidence: score.confidence, feedback: score.feedback, highlight: score.highlight };
    if (mode === 'culture') completeFinal(app.id, result);
    else completeInterview(app.id, result);
    toast(mode === 'culture' ? '🤝 Final interview sent' : '🎥 Interview submitted · AI is ranking candidates');
    close();
  });
}
