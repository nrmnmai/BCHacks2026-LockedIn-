// Perfect Matches: roles from businesses on LockedIn, ranked by skills + culture fit.
import { POOL } from '../data.js';
import { matchRole } from '../match.js';
import { state, roles, getBiz, lockIn } from '../store.js';
import { esc, mini, scoreBadge } from '../ui.js';

function card({ role, biz, m, rank, of }) {
  const applied = state.applications.some((a) => a.roleId === role.id && a.candidateId === 'me');
  return `
  <div class="card ${m.score >= 75 ? 'lit' : ''}">
    <div class="match-head">
      <div class="logo-tile">${biz.logo}</div>
      <div class="grow"><div class="h2">${esc(role.title)}</div><div class="dim">${esc(biz.name)} ${biz.verified ? '✔︎' : ''} · ${esc(biz.location)}</div></div>
      ${scoreBadge(m.score)}
    </div>
    <p class="mt12">${esc(role.blurb)}</p>
    <p class="dim mt4">${esc(role.pay)} · ✅ ${esc(biz.perk)}</p>
    <div class="row gap12 mt12">${mini('Skills', m.skillScore)}${mini('Culture', m.cultureScore ?? 0)}</div>
    <p class="strength mt12">🤝 They'd see you as #${rank} of ${of} candidates</p>
    ${m.strengths.length ? `<p class="strength">💪 ${esc(m.strengths.join(' · '))}</p>` : ''}
    ${
      m.gaps.length
        ? `<button class="gap-note" data-action="tab" data-tab="today">🎯 Close the gap: ${esc(m.gaps.map((g) => `${g.skill} (L${Math.floor(g.have)} → L${g.need})`).join(', '))}</button>`
        : ''
    }
    ${
      applied
        ? `<button class="btn locked fx" data-action="tab" data-tab="inbox">🔒 Locked in · check your inbox</button>`
        : `<button class="btn fx" data-action="lockIn" data-role="${esc(role.id)}" data-sound="none">🔒 Lock in</button>`
    }
  </div>`;
}

export function render() {
  const p = state.seeker;
  const list = roles()
    .map((role) => {
      const biz = getBiz(role.businessId);
      const m = matchRole(p, role.skills, biz);
      const others = POOL.map((c) => matchRole(c, role.skills, biz).score);
      return { role, biz, m, rank: 1 + others.filter((x) => x > m.score).length, of: others.length + 1 };
    })
    .sort((a, b) => b.m.score - a.m.score);
  const perfect = list.filter((x) => x.m.score >= 75);
  const growing = list.filter((x) => x.m.score < 75);

  return `
    <h1 class="h1">Perfect Matches 💚</h1>
    <p class="dim" style="max-width:680px">Businesses on LockedIn that wrote down exactly what they need and how their team works. Both sides are ranked, every lock-in gets a reply, and nobody gets spammed.</p>
    ${perfect.length ? `<div class="section">Perfect fit · 75%+</div><div class="grid2">${perfect.map(card).join('')}</div>` : ''}
    ${
      growing.length
        ? `<div class="section">${perfect.length ? 'Grow into these' : 'Closest so far · keep grinding to unlock perfect matches'}</div><div class="grid2">${growing.map(card).join('')}</div>`
        : ''
    }`;
}

export const actions = {
  lockIn: (el) => lockIn(el.dataset.role),
};
