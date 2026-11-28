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
- `App.tsx`  all three screens: Grind (daily reps, XP, streak), Matches (ranked jobs), Profile (skills + work style)
- `src/data.ts`  challenges + jobs (mock data, easy to extend)
- `src/match.ts`  the matching algorithm (65% skills, 35% culture fit)

## Git workflow for the team
- `main` is always demoable. Work on branches: `git checkout -b feature/<name>`, open a PR, merge small and often.
- Pull before you start: `git pull --rebase origin main`.

## Ideas to split up
1. More challenges and a real coding-question type
2. Employer side: post a role, set required skills and team culture
3. Backend (Supabase) so profiles and streaks persist
4. Demo polish: landing page, animations, pitch deck
