// Streak math. Days are integers counted in the user's local time zone.

export const todayNum = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
export const dateOf = (d: number) => new Date(d * 86400000); // read with getUTC* methods
export const weekdayLetter = (d: number) => 'SMTWTFS'[dateOf(d).getUTCDay()];

export type StreakInfo = {
  current: number;
  longest: number;
  doneToday: boolean;
  atRisk: boolean; // streak alive from yesterday but nothing done yet today
};

export function computeStreak(active: number[], frozen: number[], today: number): StreakInfo {
  const covered = new Set([...active, ...frozen]);
  const doneToday = active.includes(today);
  let d = covered.has(today) ? today : today - 1;
  let current = 0;
  while (covered.has(d)) {
    current++;
    d--;
  }
  let longest = 0;
  let run = 0;
  let prev = -Infinity;
  for (const x of [...covered].sort((a, b) => a - b)) {
    run = x === prev + 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = x;
  }
  return { current, longest, doneToday, atRisk: !doneToday && current > 0 };
}

export const RANKS = [
  { name: 'Spark', min: 0, emoji: '✨', color: '#8A96A3' },
  { name: 'Ember', min: 3, emoji: '🕯️', color: '#FFB020' },
  { name: 'Flame', min: 7, emoji: '🔥', color: '#FF7A1A' },
  { name: 'Blaze', min: 14, emoji: '☄️', color: '#FF5C5C' },
  { name: 'Inferno', min: 30, emoji: '🌋', color: '#FF3D7F' },
  { name: 'Supernova', min: 100, emoji: '🌟', color: '#C6FF3D' },
];

export const rankFor = (streak: number) => [...RANKS].reverse().find((r) => streak >= r.min)!;
export const nextRank = (streak: number) => RANKS.find((r) => r.min > streak);

export const MILESTONES = [
  { days: 3, emoji: '🥉', name: 'Warm-up' },
  { days: 7, emoji: '🗓️', name: 'One week' },
  { days: 14, emoji: '🥈', name: 'Two weeks' },
  { days: 30, emoji: '🥇', name: 'One month' },
  { days: 60, emoji: '💎', name: 'Two months' },
  { days: 100, emoji: '🏆', name: 'Century' },
  { days: 365, emoji: '👑', name: 'One year' },
];

// Demo friends so the leaderboard isn't empty.
export const FRIENDS = [
  { name: 'Maya L.', emoji: '🩺', streak: 41 },
  { name: 'Jordan P.', emoji: '💻', streak: 22 },
  { name: 'Priya S.', emoji: '📈', streak: 17 },
  { name: 'Sam O.', emoji: '🔧', streak: 9 },
  { name: 'Leo M.', emoji: '🎨', streak: 4 },
];

/** Gives a new demo account some believable history so the streak screen has something to show. */
export function seedHistory(today: number) {
  const activeDays: number[] = [];
  const frozenDays = [today - 6];
  for (let i = 1; i <= 13; i++) if (i !== 6) activeDays.push(today - i);
  for (let i = 20; i <= 30; i++) activeDays.push(today - i);
  const xpByDay: Record<string, number> = {};
  for (const d of activeDays) xpByDay[d] = 40 + ((d * 37) % 5) * 10;
  return { activeDays, frozenDays, freezes: 1, xpByDay };
}
