// Business side: post roles, see ranked candidates, describe team culture.
import { fieldOf, POOL, SKILLS, TRAIT_HINTS, TRAITS } from '../data.js';
import { matchRole } from '../match.js';
import { state, addRole, respond, reachOut, setBizTrait, commit } from '../store.js';
import { esc, chip, mini, scale, scoreBadge, shell } from '../ui.js';

// Role form state is kept here so typing doesn't get lost when the page re-renders.
let adding = null; // null = decide automatically
const form = { title: '', pay: '', blurb: '', req: {} };
let selectedRole = null;

export function bind(key, value) {
  form[key] = value;
  const btn = document.querySelector('[data-action="bPost"]');
  if (btn) btn.disabled = !(form.title.trim() && Object.keys(form.req).length);
}

function rolesTab() {
  const isAdding = adding ?? state.myRoles.length === 0;
  const list = `
    ${state.myRoles.length === 0 && !isAdding ? '<p class="mt16">No roles yet.</p>' : ''}
    ${state.myRoles
      .map(
        (r) => `<div class="card"><div class="h2">${esc(r.title)}</div><div class="dim">${esc(r.pay || 'Pay not listed')}</div>
        <p class="mt8">${esc(r.blurb)}</p>
        <div class="tags">${Object.entries(r.skills).map(([k, v]) => `<span class="tag">${esc(k)} · L${v}</span>`).join('')}</div></div>`
      )
      .join('')}
    ${
      state.myRoles.length
        ? `<button class="btn fx" data-action="tab" data-tab="candidates">See ranked candidates →</button>
           ${isAdding ? '' : '<button class="btn ghost fx" data-action="bAdd">+ Add another role</button>'}`
        : ''
    }`;
  const canPost = form.title.trim() && Object.keys(form.req).length;
  const formHTML = isAdding
    ? `<div class="card">
        <div class="h2">New role</div>
        <input class="input" id="b-title" data-bind="title" placeholder="Job title" value="${esc(form.title)}">
        <input class="input" id="b-pay" data-bind="pay" placeholder="Pay (e.g. $60-75k)" value="${esc(form.pay)}">
        <textarea class="input" id="b-blurb" data-bind="blurb" placeholder="What will they do day to day?">${esc(form.blurb)}</textarea>
        <p class="dim mt12">Tap a skill to set the level this role needs (L1-L5). Tap again to raise it.</p>
        <div class="chips">${SKILLS.map((k) => chip(form.req[k] ? `${k} · L${form.req[k]}` : k, !!form.req[k], 'bSkill', `data-k="${esc(k)}"`)).join('')}</div>
        <button class="btn fx" data-action="bPost" data-sound="none" ${canPost ? '' : 'disabled'}>Post role</button>
        ${state.myRoles.length ? '<button class="btn ghost fx" data-action="bCancel">Cancel</button>' : ''}
      </div>`
    : '';
  return `
    <h1 class="h1">Your roles</h1>
    <p class="dim">Say what the job really needs. We rank people who actually have it.</p>
    <div class="split even"><div>${list}</div><div>${formHTML}</div></div>`;
}

function candidatesTab() {
  const biz = state.myBiz;
  const role = state.myRoles.find((r) => r.id === selectedRole) || state.myRoles[0];
  if (!role) return `<h1 class="h1">Candidates</h1><p class="mt12">Post a role first and your ranked candidates appear here.</p>`;

  const apps = state.applications.filter((a) => a.roleId === role.id);
  const ranked = POOL.map((c) => ({ c, m: matchRole(c, role.skills, biz) })).sort((a, b) => b.m.score - a.m.score);

  return `
    <h1 class="h1">Candidates</h1>
    <p class="dim">Ranked by skills and fit with your team. Only people open to work appear.</p>
    <div class="chips">${state.myRoles.map((r) => chip(r.title, r.id === role.id, 'bRole', `data-id="${esc(r.id)}"`)).join('')}</div>
    ${
      apps.length
        ? `<div class="section">📥 Locked in on this role</div><div class="grid2">${apps
            .map(
              (a) => `<div class="card ${a.status === 'new' ? 'lit' : ''}">
              <div class="match-head"><div class="grow"><div class="h2">${esc(a.candidateName)}</div><div class="dim">Locked in on ${esc(role.title)}</div></div>${scoreBadge(a.score)}</div>
              ${
                a.status === 'new'
                  ? `<div class="btns"><button class="btn ghost fx" data-action="bRespond" data-id="${esc(a.id)}" data-s="passed" data-sound="none">Pass</button>
                     <button class="btn fx" data-action="bRespond" data-id="${esc(a.id)}" data-s="interested" data-sound="none">Interested</button></div>`
                  : `<p class="dim mt12" style="color:${a.status === 'interested' ? 'var(--lime)' : 'var(--dim)'}">${a.status === 'interested' ? '✅ You replied: interested' : 'You replied: passed (with feedback)'}</p>`
              }</div>`
            )
            .join('')}</div>`
        : ''
    }
    <div class="section">🌟 Open to work</div>
    <div class="grid2">
      ${ranked
        .map(({ c, m }) => {
          const done = state.contacted.includes(`${c.id}:${role.id}`);
          return `<div class="card">
            <div class="match-head"><div class="avatar" style="background:var(--card2);color:var(--text);box-shadow:none">${esc(c.name.charAt(0))}</div>
              <div class="grow"><div class="h2">${esc(c.name)}</div><div class="dim">${esc(c.headline)}</div></div>${scoreBadge(m.score)}</div>
            <div class="row gap12 mt12">${mini('Skills', m.skillScore)}${mini('Team fit', m.cultureScore ?? 0)}</div>
            ${m.strengths.length ? `<p class="strength mt8">💪 ${esc(m.strengths.join(' · '))}</p>` : ''}
            ${m.gaps.length ? `<p class="gap-note">Gaps: ${esc(m.gaps.map((g) => `${g.skill} (L${Math.floor(g.have)}/${g.need})`).join(', '))}</p>` : ''}
            ${
              done
                ? '<p class="dim mt12 glow-lime">✅ Intro sent (demo). They opted in to hear from businesses.</p>'
                : `<button class="btn fx" data-action="bReach" data-c="${esc(c.id)}" data-r="${esc(role.id)}" data-sound="none">Reach out</button>`
            }</div>`;
        })
        .join('')}
    </div>`;
}

function cultureTab() {
  const b = state.myBiz;
  return `
    <h1 class="h1">Team culture</h1>
    <p class="dim" style="max-width:640px">Describe how your team really works. Candidates are matched against this, so honesty means fewer bad hires.</p>
    <div class="grid2">
      <div class="card"><div style="font-size:34px">${b.logo}</div><div class="h2 mt8">${esc(b.name)}</div><div class="dim">${esc(b.location)}</div><p class="mt8">${esc(b.about)}</p></div>
      <div class="card">
        ${TRAITS.map(
          (t) => `<div style="margin-bottom:16px">${t}
            <div class="row between dim small"><span>${TRAIT_HINTS[t][0]}</span><span>${TRAIT_HINTS[t][1]}</span></div>
            ${scale(b.traits[t], 'bTrait', t)}</div>`
        ).join('')}
      </div>
    </div>`;
}

export function render() {
  const b = state.myBiz;
  const newApps = state.applications.filter((a) => a.status === 'new' && state.myRoles.some((r) => r.id === a.roleId)).length;
  const nav = [
    { id: 'roles', icon: '📋', label: 'Roles' },
    { id: 'candidates', icon: '🎯', label: 'Candidates', badge: newApps },
    { id: 'culture', icon: '🏢', label: 'Team Culture', short: 'Culture' },
  ];
  const body = state.bizTab === 'candidates' ? candidatesTab() : state.bizTab === 'culture' ? cultureTab() : rolesTab();
  return shell({
    nav,
    tab: state.bizTab,
    headerRight: `<span class="pill">${b.logo} ${esc(b.name)}</span>`,
    sidebarFooter: `<div class="card me-card"><div style="font-size:26px">${b.logo}</div><b>${esc(b.name)}</b>
      <div class="dim">${fieldOf(b.field).emoji} ${fieldOf(b.field).name} · ${state.myRoles.length} open role${state.myRoles.length === 1 ? '' : 's'}</div></div>`,
    body,
  });
}

export const actions = {
  bAdd: () => {
    adding = true;
    commit();
  },
  bCancel: () => {
    adding = false;
    commit();
  },
  bSkill: (el) => {
    const k = el.dataset.k;
    const next = ((form.req[k] || 0) + 1) % 6;
    if (next === 0) delete form.req[k];
    else form.req[k] = next;
    commit();
  },
  bPost: () => {
    if (!form.title.trim() || !Object.keys(form.req).length) return;
    addRole({ title: form.title.trim(), pay: form.pay.trim(), blurb: form.blurb.trim() || 'No description yet.', skills: { ...form.req } });
    Object.assign(form, { title: '', pay: '', blurb: '', req: {} });
    adding = false;
    commit();
  },
  bRole: (el) => {
    selectedRole = el.dataset.id;
    commit();
  },
  bRespond: (el) => respond(el.dataset.id, el.dataset.s),
  bReach: (el) => reachOut(POOL.find((c) => c.id === el.dataset.c), el.dataset.r),
  bTrait: (el) => setBizTrait(el.dataset.key, Number(el.dataset.v)),
};

