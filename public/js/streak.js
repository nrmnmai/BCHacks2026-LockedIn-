// Daily streaks, ranks, milestones and the activity calendar on the Profile tab. Pure functions (unit-tested).
/** Today as a whole day number in the user's local time zone (days since 1970-01-01). Used as the key for streaks. */
const todayNum = () => Math.floor((Date.now() - (new Date()).getTimezoneOffset() * 6e4) / 864e5);
const dateOf = (d) => new Date(d * 864e5);
const weekdayLetter = (d) => "SMTWTFS"[dateOf(d).getUTCDay()];
/**
 * Streak math, Duolingo-style.
 * A day counts if a task was done (active) or a streak freeze covered it (frozen).
 * The current streak may end yesterday (today isn't over yet); it's "at risk" until today has a task.
 * @returns {{current: number, longest: number, doneToday: boolean, atRisk: boolean}}
 */
function computeStreak(active, frozen, today) {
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
/** Streak ranks shown on the profile, by minimum streak length in days. */
const RANKS = [
  { name: "Spark", min: 0, emoji: "\u2728", color: "#8A96A3" },
  { name: "Ember", min: 3, emoji: "\u{1F56F}\uFE0F", color: "#FFB020" },
  { name: "Flame", min: 7, emoji: "\u{1F525}", color: "#FF7A1A" },
  { name: "Blaze", min: 14, emoji: "\u2604\uFE0F", color: "#FF5C5C" },
  { name: "Inferno", min: 30, emoji: "\u{1F30B}", color: "#FF3D7F" },
  { name: "Supernova", min: 100, emoji: "\u{1F31F}", color: "#C6FF3D" }
];
const rankFor = (streak) => [...RANKS].reverse().find((r) => streak >= r.min);
const nextRank = (streak) => RANKS.find((r) => r.min > streak);
/** Streak badges (days needed to unlock each). */
const MILESTONES = [
  { days: 3, emoji: "\u{1F949}", name: "Warm-up" },
  { days: 7, emoji: "\u{1F5D3}\uFE0F", name: "One week" },
  { days: 14, emoji: "\u{1F948}", name: "Two weeks" },
  { days: 30, emoji: "\u{1F947}", name: "One month" },
  { days: 60, emoji: "\u{1F48E}", name: "Two months" },
  { days: 100, emoji: "\u{1F3C6}", name: "Century" },
  { days: 365, emoji: "\u{1F451}", name: "One year" }
];
/** Demo friends for the streak leaderboard. */
const FRIENDS = [
  { name: "Maya L.", emoji: "\u{1FA7A}", streak: 41 },
  { name: "Jordan P.", emoji: "\u{1F4BB}", streak: 22 },
  { name: "Priya S.", emoji: "\u{1F4C8}", streak: 17 },
  { name: "Sam O.", emoji: "\u{1F527}", streak: 9 },
  { name: "Leo M.", emoji: "\u{1F3A8}", streak: 4 }
];
/** A believable past streak for a new demo profile, so the calendar and stats aren't empty. */
function seedHistory(today) {
  const activeDays = [];
  const frozenDays = [today - 6];
  for (let i = 1; i <= 13; i++) if (i !== 6) activeDays.push(today - i);
  for (let i = 20; i <= 30; i++) activeDays.push(today - i);
  const xpByDay = {};
  for (const d of activeDays) xpByDay[d] = 40 + d * 37 % 5 * 10;
  return { activeDays, frozenDays, freezes: 1, xpByDay };
}
export {
  FRIENDS,
  MILESTONES,
  RANKS,
  computeStreak,
  dateOf,
  nextRank,
  rankFor,
  seedHistory,
  todayNum,
  weekdayLetter
};
