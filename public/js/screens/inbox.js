// Inbox: replies from businesses + jobs saved from Doomscroll.
import { state, toggleSave } from '../store.js';
import { esc, avatar } from '../ui.js';

export function render() {
  const messages = state.inbox.length
    ? state.inbox
        .map(
          (m) => `
      <div class="card ${['interest','offer','hired'].includes(m.kind) ? 'lit' : ''}">
        <div class="msg-head">
          ${m.photo ? avatar(m.photo, m.from, 40) : `<span class="e">${esc(m.logo)}</span>`}
          <div class="grow"><div class="h2">${esc(m.from)}</div><div class="dim">Re: ${esc(m.roleTitle)}${m.simulated ? ' · simulated reply (demo)' : ''}</div></div>
          <span style="font-size:20px">${{ offer: '🧩', final: '🎯', hired: '🎉', interest: '🎉' }[m.kind] || '📝'}</span>
        </div>
        <p class="mt12">${esc(m.text)}</p>
        ${['offer', 'final', 'hired'].includes(m.kind) ? `<button class="btn fx" data-action="tab" data-tab="matches">${m.kind === 'offer' ? '🧩 View offer' : m.kind === 'final' ? '🤝 Go to final interview' : '🎉 See it'}</button>` : ''}
      </div>`
        )
        .join('')
    : `<button class="card fx" data-action="tab" data-tab="matches">Nothing yet. Say “I'm interested” on a role in Perfect Matches →</button>`;

  const saved = state.saved.length
    ? state.saved
        .map(
          (j) => `
      <div class="card saved-row">
        <div class="grow"><b>${esc(j.title)}</b><div class="dim">${esc(j.company)} · ${esc(j.pay)}${j.via ? ` · via ${esc(j.via)}` : ''}</div></div>
        <a class="pill fx" href="${esc(j.url)}" target="_blank" rel="noopener noreferrer" data-sound="send">Apply ↗</a>
        <button class="fx pink" style="font-size:20px;border-radius:50%;padding:4px" data-action="inboxUnsave" data-id="${esc(j.id)}" data-sound="none" title="Remove">❤️</button>
      </div>`
        )
        .join('')
    : `<button class="card fx" data-action="tab" data-tab="scroll">Double-tap a job in Doomscroll to save it here →</button>`;

  return `
    <h1 class="h1">Inbox</h1>
    <p class="dim">Every lock-in gets a real answer. No ghosting.</p>
    <div class="grid2">
      <div><div class="section">Messages</div>${messages}</div>
      <div><div class="section">Saved from Doomscroll · ${state.saved.length}</div>${saved}</div>
    </div>`;
}

export const actions = {
  inboxUnsave: (el) => {
    const job = state.saved.find((j) => j.id === el.dataset.id);
    if (job) toggleSave(job);
  },
};
