// Profile & Streak: who you are, your streak (Liftoff-style), verified skills, and work style.
import { fieldOf, TRAIT_HINTS, TRAITS } from '../data.js';
import { dateOf, FRIENDS, MILESTONES, nextRank, rankFor, RANKS, todayNum, weekdayLetter } from '../streak.js';
import { state, setSeekerTrait, resetDemo, level, streak, updateSeeker } from '../store.js';
import { esc, bar, scale, avatar } from '../ui.js';
import { PHOTO_CHOICES } from '../people.js';
import { mountMaps } from '../map.js';
import { mascot } from '../mascot.js';
import { locationCard } from './shared.js';

function streakHTML() {
  const p = state.seeker;
  const st = streak();
  const today = todayNum();
  const active = new Set(p.activeDays);
  const frozen = new Set(p.frozenDays);
  const week = Array.from({ length: 7 }, (_, i) => today - 6 + i);
  const rank = rankFor(st.current);
  const next = nextRank(st.current);
  const nextMs = MILESTONES.find((m) => m.days > st.current);

  const hero = `
  <div class="card streak-hero ${st.doneToday ? 'lit' : ''}">
    <div class="bg-emoji">🔥</div>
    <div class="big" style="text-align:center;min-width:180px">
      <div class="flame">🔥</div>
      <div class="streak-num">${st.current}</div>
      <div class="dim" style="font-weight:800;letter-spacing:1px">DAY STREAK</div>
    </div>
    <div class="grow">
      <div class="h2" style="color:${st.doneToday ? 'var(--fire)' : st.atRisk ? 'var(--warn)' : 'var(--text)'}">
        ${st.doneToday ? 'Streak secured for today 🔒' : st.atRisk ? `Your ${st.current}-day streak ends at midnight` : 'Start a new streak today'}
      </div>
      <div class="dim mt4">${st.doneToday ? 'Come back tomorrow to keep it going.' : 'Tick one task on Today to keep the fire lit.'}</div>
      <div class="week">
        ${week
          .map((d) => {
            const on = active.has(d);
            const ice = frozen.has(d);
            return `<div class="day ${d === today ? 'today' : ''}">${weekdayLetter(d)}<div class="dot ${on ? 'fire' : ice ? 'ice' : ''}">${on ? '🔥' : ice ? '❄️' : ''}</div></div>`;
          })
          .join('')}
      </div>
      ${st.doneToday ? '' : `<button class="btn fire fx" data-action="tab" data-tab="today">Keep it alive: go to Today →</button>`}
    </div>
  </div>`;

  const rankCard = `
  <div class="card">
    <div class="label">Streak rank</div>
    <div class="row gap12 mt8"><span style="font-size:40px">${rank.emoji}</span>
      <div class="grow"><div class="h2" style="color:${rank.color}">${rank.name}</div>
      <div class="dim">${next ? `${next.min - st.current} days to ${next.emoji} ${next.name}` : 'Max rank. Legendary.'}</div></div></div>
    ${next ? bar(((st.current - rank.min) / (next.min - rank.min)) * 100, rank.color, 10) : ''}
    <div class="ranks">${RANKS.map((r) => `<div style="opacity:${st.current >= r.min ? 1 : 0.3}">${r.emoji}<small>${r.min}d</small></div>`).join('')}</div>
  </div>`;

  // This month's calendar, weeks start Monday.
  const t = dateOf(today);
  const y = t.getUTCFullYear();
  const mo = t.getUTCMonth();
  const first = Date.UTC(y, mo, 1) / 86400000;
  const days = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  const lead = (dateOf(first).getUTCDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => first + i)];
  const month = t.toLocaleString('en', { month: 'long', timeZone: 'UTC' });
  const calendar = `
  <div class="card">
    <div class="row between"><span class="label">${month} ${y}</span><span class="dim">${cells.filter((d) => d !== null && active.has(d)).length} active days</span></div>
    <div class="cal">
      ${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<div class="wd">${d}</div>`).join('')}
      ${cells
        .map((d) =>
          d === null
            ? '<div class="c blank"></div>'
            : `<div class="c ${active.has(d) ? 'fire' : frozen.has(d) ? 'ice' : ''} ${d === today ? 'today' : ''} ${d > today ? 'future' : ''}">${frozen.has(d) ? '❄️' : dateOf(d).getUTCDate()}</div>`
        )
        .join('')}
    </div>
  </div>`;

  const freezes = `
  <div class="card">
    <div class="label">Streak freezes</div>
    <div class="freezes">${[0, 1, 2].map((i) => `<div class="freeze ${i < p.freezes ? 'on' : ''}">❄️</div>`).join('')}</div>
    <p class="dim mt8">A freeze protects your streak automatically if you miss a day. Earn one every 7-day streak, hold up to 3.</p>
  </div>`;

  const xp = week.map((d) => p.xpByDay[d] || 0);
  const maxXp = Math.max(60, ...xp);
  const xpCard = `
  <div class="card">
    <div class="row between"><span class="label">XP this week</span><span class="label glow-lime">${xp.reduce((a, b) => a + b, 0)} XP</span></div>
    <div class="xp-chart">
      ${week
        .map((d, i) => `<div class="xp-col ${d === today ? 'today' : ''} ${xp[i] ? '' : 'empty'}">${xp[i] || ''}<i style="height:${Math.max(4, (xp[i] / maxXp) * 80)}%"></i>${weekdayLetter(d)}</div>`)
        .join('')}
    </div>
  </div>`;

  const milestones = `
  <div class="card">
    <div class="row between"><span class="label">Milestones</span><span class="dim">Best streak: ${st.longest} days</span></div>
    <div class="badges">${MILESTONES.map((m) => {
      const got = st.longest >= m.days;
      return `<div class="mbadge ${got ? 'on' : ''}"><div class="e">${got ? m.emoji : '🔒'}</div><b>${m.days} days</b><small>${m.name}</small></div>`;
    }).join('')}</div>
    ${nextMs ? `<p class="dim mt12">Next: ${nextMs.emoji} ${nextMs.name} in ${nextMs.days - st.current} days</p>` : ''}
  </div>`;

  const board = [...FRIENDS.map((f) => ({ ...f, me: false })), { name: `${p.name} (you)`, emoji: '⭐', streak: st.current, me: true }].sort((a, b) => b.streak - a.streak);
  const leaderboard = `
  <div class="card">
    <div class="label">Friends leaderboard · demo</div>
    ${board
      .map(
        (f, i) => `<div class="leader ${f.me ? 'me' : ''}"><span class="rank ${i < 3 ? 'top' : ''}">#${i + 1}</span>
        <span style="font-size:20px;margin-right:10px">${f.emoji}</span><span class="grow" style="font-weight:${f.me ? 800 : 500}">${esc(f.name)}</span>
        <span class="fire-n">🔥 ${f.streak}</span></div>`
      )
      .join('')}
  </div>`;

  return `${hero}<div class="grid2"><div>${rankCard}${calendar}${freezes}</div><div>${xpCard}${milestones}${leaderboard}</div></div>`;
}

export function render() {
  const p = state.seeker;
  const f = fieldOf(p.field);
  const shown = [...new Set([...f.skills, 'Communication'])];

  return `
    <div class="card profile-hero">
      <div class="profile-cover"></div>
      <div class="row gap16 wrapx profile-id">
        ${avatar(p.photo, p.name, 96, 'ring big')}
        <div class="grow"><h1 class="h1">${esc(p.name)}</h1><div class="dim">${esc(p.resume.headline || 'Add a headline in your Resume tab')}</div>
          <div class="dim small mt4">${f.emoji} ${f.name} · Level ${level()} · ${p.xp} XP · 📍 ${esc(p.city)} · ✅ open to work</div></div>
        ${mascot('wink', 64, 'bob')}
      </div>
      <div class="label mt16">Profile photo</div>
      <div class="photo-pick">
        ${PHOTO_CHOICES.map((u) => `<button class="fx ${p.photo === u ? 'on' : ''}" data-action="pPhoto" data-url="${esc(u)}" title="Use this photo">${avatar(u, p.name, 44)}</button>`).join('')}
        <label class="upload fx" title="Upload your own">📷<input type="file" accept="image/*" data-change="pUpload" hidden></label>
      </div>
    </div>

    <div class="section">Location</div>
    ${locationCard('seeker')}

    <div class="section">Streak</div>
    ${streakHTML()}

    <div class="section">Skills & work style</div>
    <div class="grid2">
      <div class="card">
        <div class="label">Verified skills</div>
        <div class="dim mt4">Grow from daily tasks, not self-claims.</div>
        ${shown
          .map((k) => `<div class="mt12"><div class="row between"><span>${esc(k)}</span><span class="dim">L${p.skills[k].toFixed(1)} / 5</span></div>${bar((p.skills[k] / 5) * 100)}</div>`)
          .join('')}
      </div>
      <div class="card">
        <div class="label">How you like to work</div>
        <div class="dim mt4">Drives culture fit. Be honest, it gets you the right job.</div>
        ${TRAITS.map(
          (t) => `<div class="mt16">${t}
            <div class="row between dim small"><span>${TRAIT_HINTS[t][0]}</span><span>${TRAIT_HINTS[t][1]}</span></div>
            ${scale(p.traits[t], 'pTrait', t)}</div>`
        ).join('')}
      </div>
    </div>
    <button class="btn ghost fx" style="max-width:320px" data-action="pReset">Reset demo data</button>
    <p class="dim small mt8">New accounts start with some demo streak history so the streak section has something to show.</p>`;
}

export function mount(root) {
  mountMaps(root);
}

/** Shrink an uploaded photo to 200px so it fits in local storage. */
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const s = 200;
      c.width = c.height = s;
      const min = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, s, s);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

export const changes = {
  pUpload: async (el) => {
    const file = el.files?.[0];
    if (file) updateSeeker({ photo: await resizeImage(file) });
  },
};

export const actions = {
  pPhoto: (el) => updateSeeker({ photo: el.dataset.url }),
  pTrait: (el) => setSeekerTrait(el.dataset.key, Number(el.dataset.v)),
  pReset: () => {
    if (confirm('Reset all LockedIn demo data on this device?')) resetDemo();
  },
};

