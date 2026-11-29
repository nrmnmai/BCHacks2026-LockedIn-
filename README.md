# LockedIn 🔒

**Stop applying. Start matching.** LinkedIn is the old tech; LockedIn is its afterlife.

Hiring today means hundreds of applications, 6–7 interview rounds, and weeks of silence. LockedIn cuts it to **one offer, three steps, and a few days**:

1. 🔮 **Soul Search**: an employer describes their vision in plain words. AI turns it into an ideal candidate profile, and **LockFit** finds real people who match on skills, culture and location.
2. 🧩 **LockedIn offer**: the employer sends offers; candidates get **3 days** to accept. Accepting = a LockFit match (puzzle-lock animation).
3. 📝 **Step 1 · Written test**: AI writes a short proficiency test for exactly the skills the employer needs.
4. 🎥 **Step 2 · AI video interview**: an AI interviewer talks, listens (voice or typing) and scores communication, with your facecam on.
5. ✨ **AI ranking**: candidates are ranked best → worst (test + interview + fit), with AI notes. The list keeps updating for 3 days.
6. 🤝 **Step 3 · Final culture interview**: the employer invites their top pick to one human-style conversation, then hires.

Plus, for job seekers: **Today** (daily career to-do + streaks), **Doomscroll** (Reels for real jobs), **Career** (north star, stages, goals), **Resume** (employer view + AI review tied to your career path), **AI dream job**, and **Profile & Streak** with a location map. For employers: **Pipeline**, **Team** (hires show up automatically) and **Company** (culture + location map).

Meet **Lockie** 🔒, our mascot.

Plain **HTML + CSS + JavaScript**. No framework, no build step, no `npm install`.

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
| `GEMINI_API_KEY` **or** `ANTHROPIC_API_KEY` | Gemini (free tier) or Claude: Soul Search, AI-written tests, interviewer brain + scoring, resume review, dream job, ranking notes |
| `TAVUS_API_KEY` + `TAVUS_FACE_ID` | Optional photoreal, real-time AI human interviewer (pick a stock face in the Tavus dashboard) |
| `ADZUNA_APP_ID` + `ADZUNA_APP_KEY` | Real jobs in every career for Doomscroll |

Every feature has a **built-in fallback**, so the demo works with no keys at all. Results show a badge: `✨ Gemini` / `✨ Claude` or `⚙️ built-in`.
Keys stay on the server and never reach the browser. Never commit `.env`.

## 3-minute demo script

1. **Job seeker** → sign up (pick a city) → tick a task on **Today** (particles + streak).
2. **Perfect Matches** → accept the LockedIn offer → 🧩 LockFit → take the **test** → do the **AI interview**.
3. Wait a few seconds → **final round** invite → final culture chat → **hired** 🎉.
4. Tap the logo → **I'm hiring** → **Soul Search**: click an example vision → LockFit finds candidates (you're one of them!) → send offers.
5. **Pipeline** → watch candidates accept live → **⏩ Skip ahead 1 day** a couple of times → AI-ranked shortlist → send final interview → **Hire** → they appear on **Team**.

Tip: Profile → **Reset demo data** gives you a clean start before presenting.

## Project structure

```
server.js                 serves /public + API routes (no dependencies)
server/ai.js              AI prompts for every task (Gemini or Claude, returns JSON)
server/tavus.js           optional real-time AI human interviewer
server/jobsource.js       real jobs (Adzuna, or Jobicy + Arbeitnow)
public/index.html         the one HTML page
public/css/styles.css     the whole design system
public/js/
  app.js                  entry: picks the screen, renders, routes clicks, runs the hiring clock
  store.js                ALL state + actions, including the hiring pipeline
  ui.js                   helpers: esc(), avatar(), stepper(), modal(), shell(), toast(), burst()
  ai.js / ai-fallback.js  AI client + built-in versions of every AI task
  mascot.js               Lockie (SVG) + tips
  lockfit.js              puzzle-piece match animation
  map.js / places.js      mini maps with travel radius + city distances
  people.js               demo candidates, managers, photos
  data.js tasks.js career.js streak.js match.js jobs.js sfx.js
  screens/
    welcome.js today.js matches.js doomscroll.js career.js resume.js inbox.js profile.js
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
Wrap user/API text in `esc()`. Add class `fx` to clickable things for the glow, squish and sound.

## Credits

Placeholder portraits: randomuser.me · Cover photos: picsum.photos (Unsplash) · Maps: Leaflet, © OpenStreetMap contributors, © CARTO.
Photos and maps need internet; offline they fall back to initials and a drawn map.
