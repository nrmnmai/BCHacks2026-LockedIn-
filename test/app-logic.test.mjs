// Tests for the app's core logic, which runs in the browser but is plain JavaScript (no DOM needed):
// skill matching, travel distance, streaks, and the built-in AI fallbacks the app uses when no AI key is set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchRole, inferReq, cultureMatch } from '../public/js/match.js';
import { km, reachable } from '../public/js/places.js';
import { computeStreak } from '../public/js/streak.js';
import { FALLBACK } from '../public/js/ai-fallback.js';

const person = (skills, extra = {}) => ({ skills, traits: { Collaboration: 3, Independence: 3, Pace: 3, Structure: 3 }, city: 'Vancouver', km: 25, ...extra });

test('skill match: full marks when every required level is met, partial credit otherwise', () => {
  assert.equal(matchRole(person({ Coding: 3, Design: 2 }), { Coding: 3, Design: 2 }, null).score, 100);
  const m = matchRole(person({ Coding: 1 }), { Coding: 2, Design: 2 }, null);
  assert.equal(m.score, 25); // 1 of 4 required levels
  assert.deepEqual(m.gaps.map((g) => g.skill), ['Coding', 'Design']);
});

test('with a business, fit = 65% skills + 35% work-style match', () => {
  const biz = { traits: { Collaboration: 3, Independence: 3, Pace: 3, Structure: 3 } };
  assert.equal(matchRole(person({ Coding: 2 }), { Coding: 2 }, biz).score, 100);
  const opposite = { traits: { Collaboration: 5, Independence: 5, Pace: 5, Structure: 5 } };
  assert.equal(cultureMatch(person({}).traits, opposite.traits), 0.5);
  assert.equal(matchRole(person({ Coding: 2 }), { Coding: 2 }, opposite).score, Math.round(65 + 0.5 * 35));
});

test('inferReq reads required skills from a job posting', () => {
  const req = inferReq('Senior Python developer building REST APIs; SQL and data reporting a plus');
  assert.ok('Coding' in req && 'Data Analysis' in req);
  assert.ok(Object.keys(req).length <= 3);
});

test('distance and travel radius', () => {
  assert.equal(km('Vancouver', 'Vancouver'), 0);
  const d = km('Vancouver', 'Victoria');
  assert.ok(d > 80 && d < 130, `Vancouver-Victoria ${d} km`);
  assert.equal(reachable(person({}), { city: 'Burnaby' }).ok, true);
  assert.equal(reachable(person({}), { city: 'Toronto' }).ok, false);
  assert.equal(reachable(person({}, { remote: true }), { city: 'Toronto', remote: true }).ok, true);
});

test('streaks count consecutive active or frozen days', () => {
  const s = computeStreak([100, 99, 97], [98], 100);
  assert.equal(s.current, 4);
  assert.equal(s.doneToday, true);
  assert.equal(computeStreak([99], [], 100).atRisk, true);
});

test('built-in resume reader splits roles, dates and bullets', () => {
  const r = FALLBACK.resumeParse({
    text: `Jordan Lee\nJunior Data Analyst\njordan@email.com | (604) 555-0199\nExperience\nData Analyst Co-op — BC Hydro  Jan 2024 – Aug 2024\n• Built dashboards\n• Automated a report\nBarista, Starbucks\n2021 - Present\n- Trained 5 hires\nEducation\nBSc Statistics, SFU\n2020 – 2024`,
  });
  assert.equal(r.name, 'Jordan Lee');
  assert.equal(r.experience.length, 2);
  assert.deepEqual(r.experience.map((e) => e.company), ['BC Hydro', 'Starbucks']);
  assert.equal(r.experience[1].years, '2021–now');
  assert.match(r.education, /BSc Statistics/);
});

test('built-in job agent keeps the best chances first', () => {
  const res = FALLBACK.jobAgent({ goal: 'anything', candidates: [1, 2, 3, 4, 5, 6, 7].map((n) => ({ id: `j${n}`, chance: n * 10, why: '', tip: '' })) });
  assert.equal(res.picks.length, 6);
  assert.equal(res.picks[0].id, 'j7');
});

test('built-in cover note is grammatical and uses only real details', () => {
  const r = FALLBACK.applyPacket({ job: { title: 'Registered Nurse', company: 'Parallel Health' }, person: { name: 'Sofia Reyes', headline: 'Aspiring Junior Developer', skills: ['Patient Care'], experience: [{ title: 'Care Aide', company: 'Sunridge' }] } });
  assert.match(r.coverNote, /I’m an aspiring junior developer\./);
  assert.match(r.coverNote, /worked as a Care Aide at Sunridge/);
  assert.match(r.coverNote, /Sofia$/);
});

test('every built-in AI task returns something for empty input', () => {
  for (const [name, fn] of Object.entries(FALLBACK)) assert.ok(fn({}) !== undefined, name);
});
