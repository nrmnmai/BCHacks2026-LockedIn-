# LockedIn 🔒

**Stop applying. Start matching.** LinkedIn is the old tech; LockedIn is its afterlife.

- ✅ **Today**: a 5-minute daily to-do list built from your weakest skills (LeetCode, SBAR handoffs, sales objections, safety drills…)
- 💚 **Perfect Matches**: businesses that opted in, ranked by skills + culture fit. Every application gets a reply.
- 📱 **Doomscroll**: Reels for jobs. Real listings, infinite, one per screen, with a fit score.
- 🧭 **Career**: north-star goal, career ladder, milestones, month / year / 5-year goals.
- 🔥 **Profile & Streak**: Liftoff-style streaks, ranks, freezes, milestones.
- 🏢 **Business side**: post roles, see ranked candidates, describe team culture.

Plain **HTML + CSS + JavaScript**. No framework, no build step, no `npm install`.

## Run it

You only need Node.js 18+.

```
node server.js
```

Open http://localhost:3000. The terminal also prints an address for your phone (same Wi-Fi).

**On iPhone:** open that address in Safari → Share → **Add to Home Screen**. It opens full-screen like an app.

## Project structure

```
server.js                 tiny Node server: serves /public and /api/jobs (no dependencies)
server/jobsource.js       fetches real jobs (Adzuna if keys, else Jobicy + Arbeitnow)
public/
  index.html              the one HTML page
  css/styles.css          the whole design system (glow, glass, squish, layouts)
  js/
    app.js                entry: picks the screen, renders it, routes clicks
    store.js              ALL app state + actions (saved to localStorage)
    ui.js                 helpers: esc(), bar(), shell(), toast(), burst() VFX
    data.js               skills, careers, demo businesses / roles / candidates
    tasks.js              daily task generator (career + skill level)
    career.js             career ladders per field
    streak.js             streak math, ranks, milestones
    match.js              matching: skills 65% + culture 35%
    jobs.js               Doomscroll feed client + sample jobs fallback
    sfx.js                soft synthesized sound effects (Web Audio)
    screens/              one file per screen
      welcome.js today.js perfect.js doomscroll.js career.js inbox.js profile.js business.js
```

## How a screen works

Each file in `public/js/screens/` exports:

```js
export function render() { return `<div>...HTML...</div>`; } // build the page as a string
export const actions = {                                       // click handlers
  myAction: (el) => { /* el is the clicked element */ },
};
```

Buttons call actions with a `data-action` attribute:

```html
<button class="btn fx" data-action="myAction" data-id="42">Do it</button>
```

To change data, call a function from `store.js` (or edit `state`, then call `commit()`). The page re-renders automatically.

**Rules of thumb**
- Wrap anything from users or APIs in `esc()` before putting it in HTML.
- Add class `fx` to anything clickable: it gets the hover glow, squish, and click sound.
- `data-sound="pop"` picks a different sound; `data-sound="none"` mutes that element.
- Action names are global, so prefix them per screen (e.g. `cGoalAdd` in career).

## Adding a new tab (example)

1. Create `public/js/screens/network.js` with `render()` and `actions`.
2. In `app.js`, import it, add it to `SEEKER_TABS` and `SEEKER_SCREENS`, and spread its `actions` into `ACTIONS`.

## Real jobs

`server.js` serves `/api/jobs`, which fetches listings server-side (no CORS problems, no keys in the browser):
- **No setup:** real remote jobs from Jobicy + Arbeitnow, credited on each post; Apply goes to the original listing.
- **Every career, in Canada:** copy `.env.example` to `.env`, add free keys from https://developer.adzuna.com, restart.

If the server can't reach the internet, the feed shows sample posts. The feed is infinite: it loads more as you scroll and loops when it runs out.

## Deploying

Any host that runs Node works (Render, Railway, Fly.io): start command `node server.js`.
A static-only host (GitHub Pages, Netlify) can serve `public/`, but Doomscroll will fall back to sample jobs there.

## Git workflow for the team

- `main` is always demoable. Work on a branch: `git checkout -b feature/<name>`, open a PR, merge small and often.
- Pull before you start: `git pull --rebase origin main`.
- Never commit `.env` (it's in `.gitignore`).
