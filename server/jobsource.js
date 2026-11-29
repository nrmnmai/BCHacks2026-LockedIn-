// Real job listings for Doomscroll, Browse and the Job Agent.
// Runs inside server.js so the browser never hits CORS and API keys never ship to the browser.
// Every listing is normalised to one shape: { id, field, title, company, location, pay, description, url, via }.
//
// Sources, in order:
//   1. Adzuna  (all careers, Canada by default)  needs free keys in .env
//   2. Jobicy + Arbeitnow (no key needed)        mostly remote / tech / business roles
// Jobicy asks for credit and that "apply" goes to the original listing, which the app does.

const { send, safeUrl } = require('./http');

/** The only accepted `field` values (also the app's five careers), with the search term used for each. */
const FIELD_QUERY = {
  tech: 'software developer',
  health: 'nurse',
  business: 'sales',
  creative: 'designer',
  trades: 'electrician',
};

/** Turn an HTML job description into plain text (max 700 chars). The browser escapes it again before display. */
const strip = (html) =>
  String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 700);

/** GET a JSON API with an 8 s timeout. */
async function getJSON(url, ms = 8000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'LockedIn-hackathon-demo' } });
    if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

const k = (n) => `$${Math.round(n / 1000)}k`;

async function adzuna(field, page) {
  const id = process.env.ADZUNA_APP_ID || process.env.EXPO_PUBLIC_ADZUNA_APP_ID;
  const key = process.env.ADZUNA_APP_KEY || process.env.EXPO_PUBLIC_ADZUNA_APP_KEY;
  if (!id || !key) return null;
  const country = process.env.ADZUNA_COUNTRY || process.env.EXPO_PUBLIC_ADZUNA_COUNTRY || 'ca';
  const q = new URLSearchParams({ app_id: id, app_key: key, results_per_page: '20', what: FIELD_QUERY[field] || '' });
  const data = await getJSON(`https://api.adzuna.com/v1/api/jobs/${country}/search/${page}?${q}`);
  return (data.results || []).map((r) => ({
    id: `adz-${r.id}`,
    field,
    title: strip(r.title),
    company: (r.company && r.company.display_name) || 'Company',
    location: (r.location && r.location.display_name) || '',
    pay: r.salary_min && r.salary_max ? `${k(r.salary_min)}-${k(r.salary_max)}` : r.salary_min ? k(r.salary_min) : 'Pay not listed',
    description: strip(r.description),
    url: safeUrl(r.redirect_url),
    via: 'Adzuna',
  }));
}

async function jobicy(field, cursor) {
  const q = new URLSearchParams({ count: '30' });
  if (cursor) q.set('cursor', cursor);
  const data = await getJSON(`https://jobicy.com/api/v2/remote-jobs?${q}`);
  const jobs = (data.jobs || []).map((j) => ({
    id: `jcy-${j.id}`,
    field,
    title: strip(j.jobTitle),
    company: j.companyName || 'Company',
    location: `Remote · ${j.jobGeo || 'Anywhere'}`,
    pay:
      j.annualSalaryMin && j.annualSalaryMax
        ? `${k(j.annualSalaryMin)}-${k(j.annualSalaryMax)}${j.salaryCurrency && j.salaryCurrency !== 'USD' ? ' ' + j.salaryCurrency : ''}`
        : 'Pay not listed',
    description: strip(j.jobExcerpt && j.jobExcerpt.length > 120 ? j.jobExcerpt : j.jobDescription),
    url: safeUrl(j.url),
    via: 'Jobicy',
  }));
  return { jobs, next: data.hasMore ? data.nextCursor : null };
}

// Arbeitnow has some German-language posts; keep the feed in English.
const looksGerman = (s) => (s.match(/\b(und|wir|die|der|mit|für|sie|ist)\b/gi) || []).length >= 4;

async function arbeitnow(field, page) {
  const data = await getJSON(`https://www.arbeitnow.com/api/job-board-api?page=${page}`);
  return (data.data || [])
    .map((j) => ({
      id: `arb-${j.slug}`,
      field,
      title: strip(j.title),
      company: j.company_name || 'Company',
      location: j.remote ? `Remote · ${j.location || ''}` : j.location || '',
      pay: 'Pay not listed',
      description: strip(j.description),
      url: safeUrl(j.url),
      via: 'Arbeitnow',
    }))
    .filter((j) => !looksGerman(`${j.title} ${j.description}`));
}

// Small in-memory cache so scrolling back and forth doesn't hammer the free APIs.
// Keys are only ever built from whitelisted values, and the cache is capped, so it can't grow without bound.
const cache = new Map();
const TTL = 10 * 60 * 1000;
const MAX_ENTRIES = 300;
const MAX_PAGE = 50;

function remember(key, value) {
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value); // drop the oldest entry
  cache.set(key, { at: Date.now(), value });
}

/** Listings for one career and page: Adzuna if keys are set and it answers, else Jobicy + Arbeitnow mixed together. */
async function fetchJobs(field, page, cursor) {
  const key = `${field}|${page}|${cursor || ''}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;

  let value;
  try {
    const adz = await adzuna(field, page);
    // Empty (or out of calls) -> use the free sources below instead of showing an empty feed.
    if (adz && adz.length) value = { jobs: adz, nextCursor: null, source: 'Adzuna', hasMore: true };
  } catch (e) {
    // fall through to the no-key sources
  }
  if (!value) {
    const [a, b] = await Promise.allSettled([jobicy(field, cursor), arbeitnow(field, page)]);
    const jA = a.status === 'fulfilled' ? a.value.jobs : [];
    const jB = b.status === 'fulfilled' ? b.value : [];
    // interleave the two sources so the feed feels mixed
    const jobs = [];
    for (let i = 0; i < Math.max(jA.length, jB.length); i++) {
      if (jA[i]) jobs.push(jA[i]);
      if (jB[i]) jobs.push(jB[i]);
    }
    const errors = [a, b].filter((x) => x.status === 'rejected').map((x) => String(x.reason && x.reason.message));
    value = {
      jobs,
      nextCursor: a.status === 'fulfilled' ? a.value.next : null,
      source: 'Jobicy + Arbeitnow',
      hasMore: jobs.length > 0,
      errors,
    };
  }
  value.jobs = value.jobs.filter((j) => j.url); // a listing without a safe link can't be applied to
  if (value.jobs.length) remember(key, value);
  return value;
}

/** GET /api/jobs?field=tech&page=1&cursor=...  Unknown fields fall back to tech; page is clamped to 1-50. */
async function handleJobs(req, res) {
  const u = new URL(req.url, 'http://localhost');
  const asked = u.searchParams.get('field');
  const field = Object.hasOwn(FIELD_QUERY, asked || '') ? asked : 'tech';
  const page = Math.min(MAX_PAGE, Math.max(1, parseInt(u.searchParams.get('page') || '1', 10) || 1));
  const cursor = (u.searchParams.get('cursor') || '').replace(/[^\w.-]/g, '').slice(0, 64);
  let body;
  try {
    body = await fetchJobs(field, page, cursor);
  } catch (e) {
    console.warn('[jobs]', e.message);
    body = { jobs: [], hasMore: false, source: 'none', errors: ['Job sources unavailable'] };
  }
  send(res, 200, body);
}

module.exports = { handleJobs, fetchJobs, strip, FIELD_QUERY };
