# LockedIn architecture

This document is for anyone reviewing or extending the code: how the pieces fit together, how data moves, how it's secured, and what would change to run it at scale. For setup and the feature tour, see [README.md](README.md).

## At a glance

```mermaid
flowchart LR
  subgraph Browser["Browser (phone or laptop)"]
    UI["screens/*.js<br/>render() → HTML"] -->|actions| Store["store.js<br/>one state object"]
    Store -->|commit → re-render| UI
    Store <-->|persist| LS[(localStorage)]
    UI --> AIc["ai.js<br/>+ ai-fallback.js"]
    UI --> Jobs["jobs.js"]
  end
  subgraph Server["Node server (server.js, no dependencies)"]
    Static["static files<br/>/public"]
    AIr["POST /api/ai<br/>server/ai.js"]
    JobsR["GET /api/jobs<br/>server/jobsource.js"]
    Tavus["POST /api/tavus/*<br/>server/tavus.js"]
  end
  AIc -->|"{ task, input }"| AIr
  Jobs --> JobsR
  AIr -->|key from .env| LLM["Google Gemini<br/>or Claude"]
  JobsR --> Boards["Jobicy · Arbeitnow<br/>(Adzuna optional)"]
  Tavus --> TavusAPI["Tavus (optional)"]
  UI -.->|map tiles| OSM["OpenStreetMap"]
```

- **The browser does almost everything.** The app is a single page in plain HTML, CSS and JavaScript ES modules, with no framework and no build step. Each screen is a module that returns an HTML string; one store holds all state.
- **The server is deliberately thin.** It serves the files and proxies the three things a browser can't do safely: calling the AI with a secret key, fetching job boards (CORS), and starting a Tavus video call.
- **Every external dependency is optional.** With no keys and no internet, the app still runs end to end on built-in fallbacks.

## Code map

| Path | Role |
| --- | --- |
| `server.js` | HTTP server: route table, static files with path-traversal protection, security headers |
| `server/http.js` | Shared helpers: size-capped JSON body reader, JSON replies, rate limiter, URL sanitiser |
| `server/ai.js` | The AI tasks (a whitelist of 12 prompt templates), provider selection, Gemini/Claude calls, JSON extraction |
| `server/jobsource.js` | Job listings: fetch, normalise to one shape, strip HTML, drop unsafe links, cache |
| `server/tavus.js` | Optional photoreal interviewer (rate limited; inputs capped) |
| `public/js/app.js` | Entry point: picks the screen, renders, routes clicks (`data-action`), runs the hiring clock |
| `public/js/store.js` | All state and every action, including the hiring pipeline state machine |
| `public/js/ai.js`, `ai-fallback.js` | AI client, plus a built-in version of every AI task |
| `public/js/match.js` | The fit math (unit-tested) |
| `public/js/screens/*.js` | One file per screen: `render()`, `actions`, optional `mount`/`afterRender`/`unmount` |
| `test/` | Server, security and core-logic tests (`npm test`) |

## How a screen works

```
user clicks <button data-action="agApply" data-role="r3">
   → app.js finds actions.agApply in the current screen and calls it with the element
   → the action changes state through store.js and calls commit()
   → commit() saves to localStorage and re-renders the current screen
```

Screens never touch each other's DOM. Every string that didn't come from this codebase (names, job listings, AI replies, imported resumes) is passed through `esc()` before it's put into HTML, and every outside link through `safeUrl()`.

## The AI pipeline

```mermaid
sequenceDiagram
  participant S as Screen
  participant C as ai.js (browser)
  participant API as /api/ai (server)
  participant M as Gemini / Claude
  S->>C: ai('jobAgent', input)
  C->>API: POST { task, input }
  API->>API: rate limit · size cap · task whitelist
  API->>M: prompt (45 s timeout)
  M-->>API: text
  API->>API: extract + parse JSON
  API-->>C: { result, provider }
  C->>C: merge over FALLBACK.jobAgent(input)
  C-->>S: result + "✨ Gemini" badge
  Note over C: any error → the built-in result, badge "⚙️ built-in"
```

- **One endpoint, many tasks.** `task` must be a key of `TASKS` in `server/ai.js` (checked with `Object.hasOwn`); each task is a prompt template that asks for one JSON object in a fixed shape.
- **The AI can't break the UI.** The browser merges the AI's reply over the built-in result, so a missing field falls back to a sensible value, and a failed call shows the built-in answer instead of an error.
- **Provider-agnostic.** `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` picks the provider (`AI_PROVIDER` forces one). Gemini model names are tried in order, so a retired model name doesn't take the app down.

## Matching

`match.js` computes every fit score in the app:

- **Skill match:** each required skill level counts once (having more than required earns no bonus), so the score is "how much of the bar you clear".
- **Work-style match:** four 1–5 sliders (collaboration, independence, pace, structure), compared as distance.
- **LockFit score** = 65% skill match + 35% work-style match, and only for businesses within the person's travel radius (or remote on both sides).
- **Ranking** after the interview = written test 35% + AI interview 35% + fit 30%.
- **Job Agent "chance"** starts from fit, then adjusts for seniority versus the person's career stage, location, and what they asked for. The AI then re-ranks and explains the shortlist.

Skill levels come from the daily tasks people actually complete, not from self-reporting.

## Security

| Risk | Mitigation | Where |
| --- | --- | --- |
| API key exposure | Keys live only in `.env` on the server (git-ignored); the browser never sees them. Provider error messages are logged, not returned. | `server/ai.js` |
| Abuse of the AI quota | Per-client rate limit (40 AI calls/min; 5 Tavus calls/10 min), 200 KB body cap, 45 s upstream timeout | `server/http.js` |
| Arbitrary prompt names | Task whitelist via `Object.hasOwn` (so `__proto__`, `constructor` resolve to nothing) | `server/ai.js` |
| Path traversal | URL decoded, normalised, and required to stay inside `public/` + separator | `server.js` |
| XSS from outside data | Job HTML stripped server-side; every untrusted string escaped with `esc()`; only `http(s)` links allowed (server `safeUrl` + browser `safeUrl`) | `server/jobsource.js`, `public/js/ui.js` |
| Unbounded memory | Job feed only accepts the 5 known fields, pages 1–50, short cursors; the cache is capped at 300 entries | `server/jobsource.js` |
| Clickjacking, MIME sniffing | `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` (unused features such as geolocation and payments switched off) on every response | `server/http.js` |
| Prompt injection | User text is only ever data inside a prompt; replies must parse as JSON and are escaped before display; the Job Agent can only apply inside LockedIn and always asks before auto-applying | `server/ai.js`, `screens/agent.js` |

All of the above are covered by tests in `test/server.test.js` and `test/http.test.js`.

## Reliability

- **Graceful degradation everywhere:** AI → built-in fallbacks; job boards → cached results, then sample listings; map tiles → a drawn placeholder; photos → initials and gradients; localStorage full or blocked → the app keeps working in memory.
- **Timeouts on every outbound call:** AI 45 s, job boards 8 s, Tavus 15 s.
- **A bug in one route can't crash the server:** route handlers are wrapped and return a 500.
- **Tests:** 24 automated tests (`npm test`) run on every push via GitHub Actions on Node 22 and 24.

## Scalability

The server holds no user data and is stateless apart from two in-memory caches (job listings, rate-limit counters), so it can run as many identical instances as needed behind a load balancer. The expensive work, AI calls, is per user action and already de-duplicated in the browser.

What would change for production:

1. **Accounts and a database.** Users, applications and messages move from localStorage to a database (Postgres), behind authentication. The store's action functions are already the single place state changes, so they become API calls.
2. **Shared caches.** The rate limiter and job cache move to Redis, so limits hold across instances.
3. **Background jobs.** The demo's `tick()` clock becomes real scheduled jobs (offer expiry after 3 days, reminders) and webhooks.
4. **Job ingestion.** Instead of proxying job boards per request, a worker would pull listings on a schedule, de-duplicate them and index them for search.
5. **AI cost control.** Cache deterministic results (resume parsing, Soul Search profiles), batch ranking, and pick the cheapest model that passes evaluations.

## Known limitations (it's a hackathon prototype)

- No accounts or server-side storage: each browser holds its own data, and the other candidates and companies are demo data.
- The Job Agent can only truly apply to LockedIn roles; for outside jobs it prepares the application and you submit it.
- The interviewer uses the browser's speech recognition, which varies by browser (Chrome and Safari work best; typing always works).
- No Content-Security-Policy yet: the app loads fonts, photos and map tiles from several outside hosts, and a strict policy is the next hardening step.
