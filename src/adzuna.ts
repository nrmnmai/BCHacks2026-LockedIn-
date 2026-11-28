import { NativeModules, Platform } from 'react-native';
import { FieldId } from './data';

export type MarketJob = {
  id: string;
  field: FieldId;
  title: string;
  company: string;
  location: string;
  pay: string;
  description: string;
  url: string;
  via?: string; // where the listing came from (credited on the card)
};


const SAMPLE: MarketJob[] = [
  { id: 's1', field: 'tech', title: 'Junior Software Developer', company: 'Harbourline Software', location: 'Vancouver, BC', pay: '$70-85k', description: 'Join our engineering team to build and test web features with JavaScript and React. Collaborate with designers, fix bugs, and write clean code.', url: 'https://www.adzuna.ca' },
  { id: 's2', field: 'tech', title: 'Data Analyst', company: 'Cedar Analytics', location: 'Remote, Canada', pay: '$75-95k', description: 'Use SQL and Excel to build weekly reports and metrics dashboards. Communicate findings to stakeholders and solve data quality problems.', url: 'https://www.adzuna.ca' },
  { id: 's3', field: 'health', title: 'Registered Nurse, Medical Unit', company: 'Fraser Community Hospital', location: 'Surrey, BC', pay: '$38-52/hr', description: 'Provide clinical patient care, administer medications safely, communicate with families, and work with a collaborative nursing team.', url: 'https://www.adzuna.ca' },
  { id: 's4', field: 'health', title: 'Care Aide', company: 'Sunridge Seniors Living', location: 'Burnaby, BC', pay: '$24-27/hr', description: 'Support residents with daily care, safety, and comfort. Strong communication and patient, compassionate service required.', url: 'https://www.adzuna.ca' },
  { id: 's5', field: 'business', title: 'Inside Sales Representative', company: 'Terra Supply Co.', location: 'Calgary, AB', pay: '$55-70k + bonus', description: 'Prospect and close new accounts, hit revenue quota, and deliver excellent customer service to existing clients.', url: 'https://www.adzuna.ca' },
  { id: 's6', field: 'business', title: 'Project Coordinator', company: 'Lakeshore Construction', location: 'Toronto, ON', pay: '$60-72k', description: 'Coordinate project schedules, track deadlines and deliverables, and keep clients and the team informed. Excel experience a plus.', url: 'https://www.adzuna.ca' },
  { id: 's7', field: 'creative', title: 'Graphic Designer', company: 'Ember & Oak Marketing', location: 'Montreal, QC', pay: '$55-70k', description: 'Create brand and social designs in Figma and Adobe Creative Suite. Work closely with copywriters and clients on campaign content.', url: 'https://www.adzuna.ca' },
  { id: 's8', field: 'creative', title: 'Content Writer', company: 'Brightpath Media', location: 'Remote, Canada', pay: '$50-65k', description: 'Write and edit blog, email, and web copy. Strong writing and project deadlines. Collaborate with the design team.', url: 'https://www.adzuna.ca' },
  { id: 's9', field: 'trades', title: 'Electrician Apprentice', company: 'Summit Electrical', location: 'Surrey, BC', pay: '$23-29/hr', description: 'Assist with electrical installation and maintenance on residential sites. Follow safety procedures, troubleshoot wiring, and serve customers on site.', url: 'https://www.adzuna.ca' },
  { id: 's10', field: 'trades', title: 'HVAC Service Technician', company: 'Northern Comfort', location: 'Edmonton, AB', pay: '$30-40/hr', description: 'Diagnose and repair heating systems, maintain safety standards, and provide customer service. Problem solving and repair experience required.', url: 'https://www.adzuna.ca' },
];

// Extra sample listings so the Doomscroll feed has depth without API keys.
const MORE: [FieldId, string, string, string, string, string][] = [
  ['tech', 'QA Automation Tester', 'Pinecrest Digital', 'Victoria, BC', '$65-80k', 'Write automated tests, troubleshoot bugs, and communicate issues to developers. Python or JavaScript experience helps.'],
  ['tech', 'IT Support Specialist', 'Coastal Credit Union', 'Nanaimo, BC', '$52-62k', 'Provide customer support for staff devices, troubleshoot network problems, and document solutions.'],
  ['tech', 'Backend Developer', 'Orbit Payments', 'Toronto, ON', '$95-125k', 'Build and maintain APIs in Python, design data models, and collaborate with product on new features.'],
  ['health', 'Licensed Practical Nurse', 'Westview Care Home', 'Kelowna, BC', '$33-40/hr', 'Deliver patient care, administer medication, communicate with families and the clinical team.'],
  ['health', 'Medical Office Assistant', 'Kingsway Family Clinic', 'Vancouver, BC', '$22-26/hr', 'Book patients, manage the front desk with excellent customer service, and keep records organized.'],
  ['health', 'Physiotherapy Assistant', 'Motion Rehab', 'Richmond, BC', '$24-29/hr', 'Support patients through exercise programs, follow safety protocols, and report progress to physios.'],
  ['business', 'Customer Success Manager', 'Northlight SaaS', 'Remote, Canada', '$70-85k', 'Own client relationships, drive renewals and revenue, and solve customer problems before they escalate.'],
  ['business', 'Marketing Coordinator', 'Granville Hospitality', 'Vancouver, BC', '$50-60k', 'Coordinate campaigns, track metrics in Excel, write content, and manage project deadlines.'],
  ['business', 'Store Manager', 'Fieldhouse Outdoor', 'Squamish, BC', '$58-68k', 'Lead and mentor a team of 12, hit sales targets, and keep customer service excellent.'],
  ['creative', 'UI/UX Designer', 'Lumen Apps', 'Vancouver, BC', '$75-95k', 'Design app flows in Figma, run user research, and collaborate with engineers on UI details.'],
  ['creative', 'Social Media Creator', 'Peak Coffee Roasters', 'Whistler, BC', '$45-55k', 'Create short-form video and design posts, write captions, and manage a content calendar.'],
  ['creative', 'Video Editor', 'Northshore Films', 'North Vancouver, BC', '$55-70k', 'Edit brand and documentary content in Adobe Premiere and deliver to client project deadlines.'],
  ['trades', 'Plumber Apprentice', 'Blue Line Plumbing', 'Langley, BC', '$22-28/hr', 'Assist on residential installs and repairs, follow safety procedures, and serve customers on site.'],
  ['trades', 'Carpenter', 'Timberframe Builders', 'Abbotsford, BC', '$32-42/hr', 'Frame and finish residential builds, read plans, maintain site safety, and mentor apprentices.'],
  ['trades', 'Automotive Technician', 'Harbour Auto Service', 'Port Moody, BC', '$30-38/hr', 'Diagnose and repair vehicles, explain repairs to customers, and keep the shop safe.'],
];
SAMPLE.push(
  ...MORE.map(([field, title, company, location, pay, description], i) => ({
    id: `m${i}`, field, title, company, location, pay, description, url: 'https://www.adzuna.ca',
  }))
);

// Point every sample listing at a real, working Adzuna search for that role and city.
for (const j of SAMPLE) {
  j.url = `https://www.adzuna.ca/search?q=${encodeURIComponent(j.title)}&w=${encodeURIComponent(j.location.split(',')[0])}`;
}

/** Your field first, then everything else, like a real feed. */
const sampleFeed = (field: FieldId) => [...SAMPLE.filter((j) => j.field === field), ...SAMPLE.filter((j) => j.field !== field)];

export type MarketPage = { jobs: MarketJob[]; source: string; live: boolean; nextCursor: string | null; hasMore: boolean };

// The dev server serves /api/jobs (see metro.config.js + server/jobsource.js).
// On the web it's same-origin; in Expo Go on a phone it's the computer running `npm start`.
function apiBase(): string {
  if (Platform.OS === 'web') return '';
  // In Expo Go, the bundle URL points at the computer running `npm start`.
  const url: string | undefined = NativeModules?.SourceCode?.scriptURL;
  const m = url ? url.match(/^(https?:\/\/[^/]+)/) : null;
  return m ? m[1] : '';
}

let sampleCycle = 0;

/** One page of the feed. Real jobs when the dev server can reach the job APIs, sample jobs otherwise. */
export async function searchMarket(field: FieldId, page = 1, cursor: string | null = null): Promise<MarketPage> {
  try {
    const q = new URLSearchParams({ field, page: String(page) });
    if (cursor) q.set('cursor', cursor);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 12000);
    const res = await fetch(`${apiBase()}/api/jobs?${q.toString()}`, { signal: ctl.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error(String(res.status));
    const data = (await res.json()) as { jobs?: MarketJob[]; source?: string; nextCursor?: string | null; hasMore?: boolean };
    if (data.jobs && data.jobs.length) {
      return { jobs: data.jobs, source: data.source || 'live', live: true, nextCursor: data.nextCursor ?? null, hasMore: !!data.hasMore };
    }
    if (page > 1) return { jobs: [], source: data.source || 'live', live: true, nextCursor: null, hasMore: false };
  } catch {
    // no dev server route (static build) or offline: fall back to samples
  }
  // Sample feed never runs out: each pass gets fresh ids so it can loop forever.
  const cycle = sampleCycle++;
  const jobs = sampleFeed(field).map((j) => ({ ...j, id: `${j.id}~${cycle}` }));
  return { jobs, source: 'sample', live: false, nextCursor: null, hasMore: true };
}
