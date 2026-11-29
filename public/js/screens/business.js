// Employer side: Soul Search, Pipeline, Team, Company. This file is the frame + Team + Company tabs.
import { fieldOf, TRAIT_HINTS, TRAITS } from '../data.js';
import { mascot } from '../mascot.js';
import { coverStyle, PHOTO_CHOICES } from '../people.js';
import { state, addTeamMember, removeTeamMember, setBizTrait, updateBiz } from '../store.js';
import { esc, avatar, scale, shell } from '../ui.js';
import { locationCard } from './shared.js';
import * as Search from './biz-search.js';
import * as Pipeline from './biz-pipeline.js';

const member = { name: '', role: '' };
const about = { text: null };

export function bind(key, value) {
  if (key === 'aboutText') about.text = value;
  else if (key.startsWith('m.')) member[key.slice(2)] = value;
  else Search.bind(key, value);
}

function teamTab() {
  const b = state.myBiz;
  const hired = b.team.filter((t) => t.hired);
  return `
    <div class="card company-banner" style="${coverStyle(b.name, 1400, 360)}">
      <div class="cover-fade"></div>
      <div class="banner-inner"><span class="logo-tile">${esc(b.logo)}</span><div><div class="h1" style="margin:0">${esc(b.name)}</div><div class="dim">${b.team.length} people · 📍 ${esc(b.city || '')}</div></div></div>
    </div>
    ${hired.length ? `<div class="section">🎉 Hired through LockedIn · ${hired.length}</div><div class="team-grid">${hired.map(memberCard).join('')}</div>` : ''}
    <div class="section">Team members</div>
    <div class="team-grid">
      ${b.team.filter((t) => !t.hired).map(memberCard).join('')}
      <div class="card member add">
        <div class="label">Add a team member</div>
        <input class="input" id="m-name" data-bind="m.name" placeholder="Name" value="${esc(member.name)}">
        <input class="input" id="m-role" data-bind="m.role" placeholder="Role" value="${esc(member.role)}" data-enter="tAdd">
        <button class="btn fx" data-action="tAdd">+ Add</button>
      </div>
    </div>`;
}

const memberCard = (t) => `
  <div class="card member ${t.hired ? 'lit' : ''}">
    ${avatar(t.photo, t.name, 72, 'ring')}
    <b class="mt8">${esc(t.name)}</b>
    <div class="dim">${esc(t.role)}</div>
    ${t.hired ? `<span class="tag lime mt8">🧩 Hired via LockedIn${t.days ? ` · ${t.days} day${t.days > 1 ? 's' : ''}` : ''}</span>` : `<button class="x" data-action="tRemove" data-id="${t.id}" title="Remove">×</button>`}
  </div>`;

function companyTab() {
  const b = state.myBiz;
  return `
    <div class="page-head"><div><h1 class="h1">Company</h1><p class="dim">What candidates see, and what LockFit matches against.</p></div></div>
    <div class="grid2">
      <div>
        <div class="card company-card">
          <div class="cover" style="${coverStyle(b.name, 900, 260)}"><div class="cover-fade"></div><div class="cover-logo">${esc(b.logo)}</div></div>
          <div class="h2 mt12">${esc(b.name)}</div>
          <div class="dim">${fieldOf(b.field).emoji} ${fieldOf(b.field).name} · ${esc(b.location)}</div>
          <textarea class="input" id="c-about" data-bind="aboutText">${esc(about.text ?? b.about)}</textarea>
          <button class="btn ghost fx" data-action="cSaveAbout">Save description</button>
        </div>
        <div class="section">Location</div>
        ${locationCard('biz')}
      </div>
      <div>
        <div class="section" style="margin-top:0">Team culture</div>
        <div class="card">
          <p class="dim">How your team really works. Candidates are matched against this, so honesty means fewer bad hires.</p>
          ${TRAITS.map(
            (t) => `<div class="mt16">${t}<div class="row between dim small"><span>${TRAIT_HINTS[t][0]}</span><span>${TRAIT_HINTS[t][1]}</span></div>${scale(b.traits[t], 'bTrait', t)}</div>`
          ).join('')}
        </div>
      </div>
    </div>`;
}

const TABS = { search: Search, pipeline: Pipeline };

export function render() {
  const b = state.myBiz;
  if (!b.manager && b.team?.length) b.manager = { name: b.team[0].name, role: b.team[0].role, photo: b.team[0].photo };
  const waiting = state.apps.filter((a) => a.bizId === 'mine' && (a.stage === 'interested' || (a.stage === 'final' && a.final) || (a.stage === 'interviewed' && !a.finalInvitedAt))).length;
  const nav = [
    { id: 'search', icon: '🔮', label: 'Soul Search', short: 'Search' },
    { id: 'pipeline', icon: '🧩', label: 'Pipeline', badge: waiting },
    { id: 'team', icon: '👥', label: 'Team' },
    { id: 'company', icon: '🏢', label: 'Company' },
  ];
  const tab = state.bizTab in TABS || ['team', 'company'].includes(state.bizTab) ? state.bizTab : 'search';
  const body = TABS[tab] ? TABS[tab].render() : tab === 'team' ? teamTab() : companyTab();
  return shell({
    nav,
    tab,
    headerRight: `<span class="pill">${esc(b.logo)} ${esc(b.name)}</span>`,
    sidebarFooter: `<div class="card me-card"><div class="row gap10">${avatar(b.manager?.photo, b.manager?.name || b.name, 38)}<div class="grow"><b>${esc(
      b.manager?.name || b.name
    )}</b><div class="dim small">${esc(b.manager?.role || 'Hiring')}</div></div></div><div class="dim small mt8">${esc(b.logo)} ${esc(b.name)} · ${state.searches.length} search${
      state.searches.length === 1 ? '' : 'es'
    }</div></div>`,
    body,
  });
}

export function mount() {
  if (state.bizTab === 'pipeline') Pipeline.mount();
}
export function afterRender() {
  if (state.bizTab === 'pipeline') Pipeline.afterRender();
}

export const actions = {
  ...Search.actions,
  ...Pipeline.actions,
  tAdd: () => {
    if (!member.name.trim()) return document.getElementById('m-name')?.focus();
    const photo = PHOTO_CHOICES[(member.name.length * 7 + state.myBiz.team.length) % PHOTO_CHOICES.length];
    addTeamMember({ name: member.name.trim(), role: member.role.trim() || 'Team member', photo });
    member.name = member.role = '';
  },
  tRemove: (el) => removeTeamMember(el.dataset.id),
  cSaveAbout: () => {
    if (about.text != null) updateBiz({ about: about.text });
  },
  bTrait: (el) => setBizTrait(el.dataset.key, Number(el.dataset.v)),
};

export { mascot };
