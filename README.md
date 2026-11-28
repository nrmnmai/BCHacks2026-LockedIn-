# LockedIn 🔒
LinkedIn is the old tech. LockedIn is the afterlife: fewer feeds, better matches, daily skill reps.

**Pitch:** Applying to 200 jobs and hearing nothing is a matching problem. LockedIn scores you against roles on *verified* skills (earned through daily 5-minute reps, Duolingo style) plus how you like to work, so you get hired for the RIGHT job.

## Run it
```
npm install
npm run web      # website at http://localhost:8081
npm start        # scan the QR with the Expo Go app on your iPhone
```
One codebase -> iPhone app + website (Expo / React Native Web).

## Where things live
- `App.tsx`  entry, routing, toast notifications
- `src/ui.tsx`  theme, `Press` (squish + hover glow + sound), `Burst`/`FloatUp` VFX, `CursorLight`, `AppShell` (sidebar website on desktop, bottom tabs on phone)
- `src/screens/Welcome.tsx`  landing page + onboarding
- `src/screens/Seeker.tsx`  Today (daily to-do), Perfect Matches, Inbox, Profile & Streak
- `src/screens/Career.tsx`  career ladder, north-star goal, milestones, month/year/5-year goals
- `src/screens/Streak.tsx`  streak section shown inside Profile
- `src/screens/Doomscroll.tsx`  reels-style job feed (snap scroll, double-tap save, arrow keys on desktop)
- `src/screens/Business.tsx`  Roles, Candidates, Team Culture
- `src/career.ts`  career paths per field (stages, required skills, milestones)
- `src/sfx.ts`  synthesized sound effects (Web Audio, no files) + mute
- `src/tasks.ts`  daily task generator (career + skill level)
- `src/streak.ts`  streak math, ranks, milestones
- `src/match.ts`  matching (skills 65% + culture 35%; skills-only for market jobs)
- `src/adzuna.ts`  client for `/api/jobs` + sample fallback
- `server/jobsource.js`  real-job fetching (Adzuna / Jobicy / Arbeitnow), used by the dev server
- `src/store.tsx`  app state; saved to localStorage on web so refresh keeps your data

## Real jobs in Doomscroll
`npm run web` / `npm start` also serve a small `/api/jobs` endpoint (see `metro.config.js` and `server/jobsource.js`).
It fetches real listings server-side, so there are no CORS problems and no keys in the browser:
- **No setup:** real remote jobs from Jobicy + Arbeitnow (credited on each post; Apply goes to the original listing).
- **Every career, in Canada:** copy `.env.example` to `.env`, add free Adzuna keys from https://developer.adzuna.com, restart.
If the endpoint can't reach the internet, the feed falls back to sample posts. The feed is infinite: it keeps loading pages and loops when it runs out.
Note: a static `expo export` has no `/api/jobs`, so a deployed site needs a small serverless function doing the same thing.

## Git workflow for the team
- `main` is always demoable. Work on branches: `git checkout -b feature/<name>`, open a PR, merge small and often.
- Pull before you start: `git pull --rebase origin main`.

## Ideas to split up
1. More challenges and a real coding-question type
2. Employer side: post a role, set required skills and team culture
3. Backend (Supabase) so profiles and streaks persist
4. Demo polish: landing page, animations, pitch deck
