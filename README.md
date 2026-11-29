# LockedIn 🔒

**Stop applying. Start matching.** LinkedIn turned into a feed; LockedIn is its afterlife. Built for BCHacks 2026 (theme: Afterlife).

Hiring today means hundreds of applications, 6 rounds of interviews, and weeks of silence. LockedIn turns it into **one offer and three short steps**, and everyone gets an answer.

![tests](https://github.com/nrmnmai/BCHacks2026-LockedIn-/actions/workflows/test.yml/badge.svg) · No dependencies · Node 18+ · [Architecture, security and scaling notes →](ARCHITECTURE.md)

### For job seekers
- ✅ **Today**: a Duolingo-style daily to-do list of 5-minute tasks aimed at your weakest skills, with XP and streaks. Skills are earned, not claimed.
- 🔎 **Find a job**, four views in one tab:
  - 🤖 **Job Agent**: tell Lockie what you want; it scores every job for your real chance of getting it, applies to LockedIn roles for you (with optional auto-apply after a confirm), and writes ready-to-paste applications for jobs on other sites.
  - 💚 **Perfect Matches**: your LockedIn offers moving through the 3 steps.
  - 📱 **Doomscroll**: Reels, but every post is a real job with a fit score.
  - 🗂️ **Browse**: every job in your career, split into specialties (Frontend, Game dev, Nursing…) and grouped by fit.
- 🧭 **Career**: an AI dream-job quiz, your long-term goal, and the stages to get there.
- 📄 **Resume**: a resume page you edit in place; drop in a PDF/Word file and AI fills it in, then reviews it.

### For employers
1. 🔮 **Soul Search**: describe the person you need in plain words; AI turns it into a candidate profile.
2. 🧩 **LockFit**: finds and ranks real people by skills, work style and travel distance, then sends **LockedIn offers** (3 days to accept).
3. 📝 **Step 1 · AI-written test** for exactly the skills the role needs.
4. 🎥 **Step 2 · AI video interview** that talks, listens and scores answers.
5. ✨ **AI ranking**: test 35% + interview 35% + fit 30%, updating live.
6. 🤝 **Step 3 · One live call**: the employer offers time slots and a video link, phone or address; the candidate books one. Then **Hire**.

Meet **Lockie** 🔒, our mascot. Plain **HTML + CSS + JavaScript**, no framework, no build step, no `npm install`.

## Run it

Needs Node.js 18+.

```
node server.js
```

Open http://localhost:3000. The terminal shows which features are live.

**On iPhone:** open the "On your phone" address in Safari → Share → **Add to Home Screen**.
Note: browsers only allow camera and voice on `localhost` or `https`. Over plain Wi-Fi `http://` the interview still works by typing.

## Turning on the real AI (recommended)

Copy `.env.example` to `.env`, fill in what you have, restart `node server.js`:

| Key | What it powers |
|---|---|
| `GEMINI_API_KEY` **or** `ANTHROPIC_API_KEY` | Gemini (free tier) or Claude: Soul Search, AI-written tests, the interviewer's questions and scoring, ranking notes, resume import and review, the dream-job quiz, and the Job Agent's picks and cover notes |
| `TAVUS_API_KEY` + `TAVUS_FACE_ID` | Optional photoreal, real-time AI human interviewer (pick a stock face in the Tavus dashboard) |
| `ADZUNA_APP_ID` + `ADZUNA_APP_KEY` | Optional (paid): local jobs in every career. Without it, the free Jobicy + Arbeitnow feeds are used |

Every feature has a **built-in fallback**, so the demo works with no keys at all. Results show a badge: `✨ Gemini` / `✨ Claude` or `⚙️ built-in`.
Keys stay on the server and never reach the browser; `.env` is git-ignored. AI calls are rate limited per user to protect your quota.

## 3-minute demo script

1. **Job seeker** → sign up → tick a task on **Today** (streak + XP).
2. **Find a job → Job Agent** → tap “Jobs I’d most likely get” → **Apply for me**. Flick through **Doomscroll** and **Browse**.
3. **Career** → take the **dream-job quiz**.
4. Tap the logo → **I'm hiring** → **Soul Search**: click an example → LockFit finds candidates → send offers.
5. **Pipeline** → **⏩ Skip ahead 1 day** a few times → AI-ranked shortlist → **View resume** → **Invite to final interview** → **Hire** → they appear on **Team**.

Tip: Profile → **Reset demo data** gives you a clean start before presenting.

## Tests and quality

```
npm test        # 24 tests: server security, API input checks, matching, streaks, AI fallbacks (Node 22+)
npm run check   # syntax check of the server files
```

The tests need no network or API keys: outside services are replaced with fakes. They also run on every push (GitHub Actions, see `.github/workflows/test.yml`).
How the app is secured, how it stays up when services fail, and what would change at scale: [ARCHITECTURE.md](ARCHITECTURE.md).

## Project structure

```
server.js                 route table, static files (path-traversal safe), security headers. No dependencies
server/http.js            shared helpers: size-capped JSON bodies, rate limiter, URL sanitiser
server/ai.js              the 12 AI tasks (a whitelist of prompts), Gemini or Claude, JSON replies
server/jobsource.js       real jobs: Jobicy + Arbeitnow (or Adzuna), cleaned, cached, links checked
server/tavus.js           optional real-time AI human interviewer
test/                     npm test: server + security tests, core logic tests
ARCHITECTURE.md           diagrams, security model, reliability, scaling plan
public/index.html         the one HTML page
public/css/styles.css     the whole design system
public/js/
  app.js                  entry: picks the screen, renders, routes clicks, runs the hiring clock
  store.js                ALL state + actions, including the hiring pipeline
  ui.js                   helpers: esc(), safeUrl(), avatar(), stepper(), modal(), shell(), toast(), burst()
  ai.js / ai-fallback.js  AI client + built-in versions of every AI task
  mascot.js               Lockie (SVG) + tips
  lockfit.js              puzzle-piece match animation
  map.js / places.js      mini maps with travel radius + city distances
  people.js               demo candidates, managers, photos
  resume-import.js        reads PDF / Word / text resumes in the browser
  match.js                fit scores: skills + work style (unit-tested)
  data.js tasks.js career.js streak.js jobs.js sfx.js
  screens/
    welcome.js today.js matches.js doomscroll.js browse.js agent.js career.js resume.js inbox.js profile.js
    dream-quiz.js                 the dream-job quiz
    test.js interview.js          the step 1 and step 2/3 full-screen flows
    business.js biz-search.js biz-pipeline.js   employer side
    shared.js                     resume card, candidate popup, location editor
```

## How a screen works

Each file in `public/js/screens/` exports `render()` (returns an HTML string) and `actions` (click handlers):

```html
<button class="btn fx" data-action="myAction" data-id="42">Do it</button>
```

Change data through `store.js` (or edit `state` and call `commit()`); the page re-renders.
Wrap every outside string (names, job listings, AI replies) in `esc()` and outside links in `safeUrl()`. Add class `fx` to clickable things for the glow, squish and sound.

## Credits

Placeholder portraits: randomuser.me · Cover photos: picsum.photos (Unsplash) · Maps: Leaflet (bundled in public/vendor), © OpenStreetMap contributors · PDF reading: pdf.js (bundled) · Job listings: Jobicy, Arbeitnow · AI: Google Gemini.
Built with help from Claude (Anthropic) as an AI coding assistant.
Photos and maps need internet; offline they fall back to initials and a drawn map.
