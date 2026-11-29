// Career planning data and helpers: the stage ladder per field, the goal timeframes, and progress math.
/** The three goal timeframes on the Career tab. */
const HORIZONS = [
  { id: "month", label: "This month", emoji: "\u{1F5D3}\uFE0F" },
  { id: "year", label: "This year", emoji: "\u{1F680}" },
  { id: "five", label: "5 years", emoji: "\u{1F3D4}\uFE0F" }
];
/**
 * The career ladder for each field: 4 stages, each with the skill levels it needs, typical years and pay (CAD),
 * and concrete milestones. A person's stage is the highest one whose skill requirements they fully meet.
 */
const PATHS = {
  tech: [
    { title: "Aspiring Developer", years: "Start here", pay: "Learning", skills: { Coding: 1, "Problem Solving": 1 }, milestones: ["Finish one beginner course end to end", "Push 3 small projects to GitHub", "Solve 30 easy LeetCode problems"] },
    { title: "Junior Developer", years: "0-2 yrs", pay: "$60-85k", skills: { Coding: 3, "Problem Solving": 3, Communication: 2 }, milestones: ["Ship a full-stack project real people use", "Get one pull request merged into open source", "Pass 3 mock technical interviews"] },
    { title: "Software Engineer", years: "2-5 yrs", pay: "$90-130k", skills: { Coding: 4, "Data Analysis": 3, "Problem Solving": 4, Communication: 3 }, milestones: ["Own a feature from design to launch", "Mentor a junior developer", "Write a design doc that gets approved"] },
    { title: "Senior / Lead Engineer", years: "5+ yrs", pay: "$130-180k", skills: { Coding: 5, "Problem Solving": 5, Communication: 4, Leadership: 4 }, milestones: ["Lead a multi-person project", "Set technical direction for a team", "Give a talk or publish a technical post"] }
  ],
  health: [
    { title: "Health Care Student", years: "Start here", pay: "Learning", skills: { "Patient Care": 1, Communication: 1 }, milestones: ["Complete first aid and CPR certification", "Volunteer 40 hours in a care setting", "Shadow a nurse for a full shift"] },
    { title: "Registered Nurse", years: "0-3 yrs", pay: "$75-95k", skills: { "Patient Care": 3, Communication: 3, "Safety & Trades": 3 }, milestones: ["Pass the NCLEX", "Finish a new-grad residency program", "Get comfortable with SBAR handoffs on every shift"] },
    { title: "Charge Nurse", years: "3-7 yrs", pay: "$95-115k", skills: { "Patient Care": 4, Communication: 4, Leadership: 3, "Problem Solving": 3 }, milestones: ["Earn a specialty certification", "Precept two new nurses", "Lead a unit quality-improvement project"] },
    { title: "Nurse Manager / NP", years: "7+ yrs", pay: "$115-150k", skills: { "Patient Care": 5, Leadership: 4, "Project Management": 3, Communication: 5 }, milestones: ["Complete a master's program", "Manage a unit budget and schedule", "Present at a nursing conference"] }
  ],
  business: [
    { title: "Business Assistant", years: "Start here", pay: "$40-50k", skills: { "Customer Service": 1, Communication: 1 }, milestones: ["Learn Excel basics: sums, filters, charts", "Handle 50 customer conversations", "Build a 60-second personal pitch"] },
    { title: "Account Exec / Coordinator", years: "0-3 yrs", pay: "$55-80k", skills: { Sales: 3, "Customer Service": 3, "Project Management": 2 }, milestones: ["Hit quota or a project deadline 3 times in a row", "Run a client meeting solo", "Build a weekly metrics report"] },
    { title: "Team Manager", years: "3-7 yrs", pay: "$85-120k", skills: { Sales: 4, Leadership: 3, "Data Analysis": 3, "Project Management": 3 }, milestones: ["Hire and onboard someone", "Own a team target for a full year", "Take a management course"] },
    { title: "Director", years: "7+ yrs", pay: "$130-180k", skills: { Leadership: 5, "Data Analysis": 4, Sales: 4, Communication: 5 }, milestones: ["Set strategy for a department", "Present to executives or a board", "Grow a team of managers"] }
  ],
  creative: [
    { title: "Aspiring Creative", years: "Start here", pay: "Learning", skills: { Design: 1, Writing: 1 }, milestones: ["Complete 10 daily design or writing prompts", "Learn Figma or Adobe basics", "Publish a simple portfolio page"] },
    { title: "Junior Designer / Writer", years: "0-2 yrs", pay: "$45-60k", skills: { Design: 3, Writing: 2, Communication: 2 }, milestones: ["Complete 3 real client or volunteer projects", "Get a portfolio review from a pro", "Ship one piece that went live"] },
    { title: "Designer / Content Lead", years: "2-5 yrs", pay: "$65-90k", skills: { Design: 4, Writing: 3, "Project Management": 3, Communication: 3 }, milestones: ["Own a brand or campaign end to end", "Write 3 case studies with results", "Present work to a client solo"] },
    { title: "Creative Director", years: "5+ yrs", pay: "$100-150k", skills: { Design: 5, Leadership: 4, Communication: 4, "Project Management": 4 }, milestones: ["Lead a creative team", "Win a pitch for a new client", "Get work featured or awarded"] }
  ],
  trades: [
    { title: "Pre-Apprentice", years: "Start here", pay: "$18-22/hr", skills: { "Safety & Trades": 1, "Problem Solving": 1 }, milestones: ["Get safety certifications for your trade", "Complete a trades foundation program", "Find a sponsoring employer"] },
    { title: "Apprentice", years: "0-4 yrs", pay: "$22-32/hr", skills: { "Safety & Trades": 3, "Customer Service": 2, "Problem Solving": 3 }, milestones: ["Log your first 1,000 hours", "Pass level 1 and 2 technical training", "Work a job site with zero safety incidents"] },
    { title: "Journeyperson", years: "4-8 yrs", pay: "$35-48/hr", skills: { "Safety & Trades": 4, "Problem Solving": 4, "Customer Service": 3 }, milestones: ["Earn your Red Seal or licence", "Mentor an apprentice", "Run a job from quote to completion"] },
    { title: "Foreman / Business Owner", years: "8+ yrs", pay: "$90-150k+", skills: { "Safety & Trades": 5, Leadership: 4, "Project Management": 3, "Customer Service": 4 }, milestones: ["Lead a crew on a large project", "Get your contractor licence", "Land 5 repeat customers"] }
  ]
};
/** Index of the highest stage the person fully qualifies for (stages are climbed in order; 0 = the first). */
function currentStage(path, skills) {
  let at = 0;
  for (let i = 0; i < path.length; i++) {
    const ok = Object.entries(path[i].skills).every(([k, need]) => (skills[k] ?? 0) >= need);
    if (ok) at = i;
    else break;
  }
  return at;
}
/** Share (0-1) of a stage's required skill levels the person already has. */
function stageProgress(stage, skills) {
  const req = Object.entries(stage.skills);
  const got = req.reduce((n, [k, need]) => n + Math.min(skills[k] ?? 0, need), 0);
  const total = req.reduce((n, [, need]) => n + need, 0);
  return total ? got / total : 1;
}
/** Starter month / year / 5-year goals for a new user, written from their field's path. */
function seedGoals(field) {
  const p = PATHS[field];
  return [
    { id: "g1", horizon: "month", text: "Finish the daily grind on 20 days this month", done: false },
    { id: "g2", horizon: "month", text: `Start: ${p[1].milestones[0]}`, done: false },
    { id: "g3", horizon: "year", text: `Land a ${p[1].title} role`, done: false },
    { id: "g4", horizon: "year", text: "Grow my network by 20 people in my field", done: false },
    { id: "g5", horizon: "five", text: `Become a ${p[p.length - 1].title}`, done: false }
  ];
}
export {
  HORIZONS,
  PATHS,
  currentStage,
  seedGoals,
  stageProgress
};
