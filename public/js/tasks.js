// The daily grind: picks today's practice tasks from the person's weakest skills.
import { fieldOf } from './data.js';
const TIER_NAMES = ["Beginner", "Intermediate", "Advanced"];
/**
 * Practice tasks per skill, in three difficulty tiers (Beginner, Intermediate, Advanced), two options each.
 * Each is designed to take 10-20 minutes and to be something you actually do, not a quiz.
 */
const TASKS = {
  Coding: [
    ["Solve 2 easy LeetCode problems (arrays or strings)", "Build or fix one small feature in a personal project"],
    ["Solve 2 medium LeetCode problems (hash maps or two pointers)", "Read open-source code for 20 minutes and note 3 patterns"],
    ["Solve 1 hard LeetCode problem, then study the top solution", "Refactor one old project file and write why in the commit message"]
  ],
  "Data Analysis": [
    ["Do 2 beginner SQL exercises (SELECT and WHERE)", "Make a chart in Excel or Sheets from any dataset"],
    ["Solve 2 SQL JOIN problems", "Find one insight in a public dataset and write it in 2 sentences"],
    ["Solve 1 SQL window-function problem", "Build a small dashboard and explain what decision it supports"]
  ],
  "Problem Solving": [
    ["Do 1 logic puzzle or brain teaser", "Write down a problem you hit today and 3 ways to solve it"],
    ['Pick a real problem and run a "5 whys" root-cause analysis', "Answer one estimation question out loud (e.g. piano tuners in a city)"],
    ["Work through a real case study and pitch your fix in 3 minutes", "Find a flaw in a process you use daily and design a better one"]
  ],
  Communication: [
    ["Practice your 60-second intro out loud once", "Rewrite one email so it is half as long"],
    ['Record yourself answering "Tell me about a failure" and replay it', "Explain a concept from your field to someone outside it"],
    ["Run a 10-minute mock interview with a friend or AI", "Give someone specific, kind feedback on their work"]
  ],
  "Customer Service": [
    ["Write how you would reply to an angry customer in 3 sentences", "Read 5 reviews of a business and note what upset people"],
    ["Role-play de-escalating a complaint with a friend", "Write a reply to a bad review that keeps the customer"],
    ["Design a 3-step service-recovery plan for a common failure", "Interview someone in a customer-facing role for 15 minutes"]
  ],
  Sales: [
    ["Write 3 questions you would ask a prospect before pitching", "Pick a product and state its value in one sentence"],
    ['Practice answering "it is too expensive" out loud, 3 ways', "Write a cold outreach message and cut it to 4 sentences"],
    ["Run a full 10-minute mock discovery call", "Build a one-page account plan for a target customer"]
  ],
  "Patient Care": [
    ["Review the 5 rights of medication administration and quiz yourself", "Practice a clear bedside introduction out loud"],
    ["Practice an SBAR handoff for a made-up patient, out loud", "Study one common condition: signs, red flags, first actions"],
    ["Work through a complex case and prioritize the first 3 actions", "Give a 2-minute patient-education talk on one topic"]
  ],
  "Project Management": [
    ["Break one goal into 5 tasks with owners and dates", "Order your to-do list by impact, not by ease"],
    ["Draft a one-page project plan with milestones and risks", "Run a 15-minute retrospective on something you finished"],
    ["Build a critical-path timeline for a real project and stress-test it", "Write a stakeholder update that leads with the risks"]
  ],
  Design: [
    ["Redesign one screen or poster you use daily in 20 minutes", "Study one great layout and sketch why it works"],
    ["Do a 30-minute design challenge from a daily prompt", "Critique one app's hierarchy and write 3 fixes"],
    ["Build a mini design system: 5 colors, 3 type sizes, spacing", "Present a design decision and defend it with user reasoning"]
  ],
  Writing: [
    ["Write 100 words about your work with no filler", "Rewrite a vague headline to name a specific benefit"],
    ["Write 300 words, then cut it by 30%", "Draft 3 headline options and pick the strongest"],
    ["Write a 600-word case study of a project with real results", "Edit a peer's draft with specific comments"]
  ],
  Leadership: [
    ["Write how you would give a teammate feedback privately", "Offer help to one person today and note what happened"],
    ["Plan a 15-minute meeting that ends in a clear decision", "Write a delegation message with context, goal, and deadline"],
    ["Hold a coaching conversation and write what you would change", "Draft a team goal with measurable outcomes"]
  ],
  "Safety & Trades": [
    ["Review the safety rules for your trade and quiz yourself on 5", "Watch a PPE or lockout/tagout walkthrough and note the key steps"],
    ["Inspect a tool or workspace with a safety checklist", "Study one code section for your trade and summarize it"],
    ["Plan a job-site hazard assessment for a made-up job", "Write step-by-step procedures for a task you know well"]
  ]
};
/** One career habit added to every day's list, rotating daily. */
const UNIVERSAL = [
  { skill: "Writing", text: "Add one measurable result to a resume bullet" },
  { skill: "Communication", text: "Message one person in your field and ask about their work" },
  { skill: "Communication", text: "Follow 3 people or companies you admire and note what they do well" },
  { skill: "Problem Solving", text: "Read one industry article and write 2 takeaways" }
];
/** Skill level 0-2.9 -> Beginner tasks, 3-3.9 -> Intermediate, 4+ -> Advanced. */
const tierFor = (level) => level < 3 ? 0 : level < 4 ? 1 : 2;
const MINUTES = [10, 15, 20];
/**
 * Today's to-do list: one task for each of the person's 3 weakest skills in their field, at the right difficulty,
 * plus one universal career habit. The same day always gives the same list (it rotates by day number).
 */
function dailyTasks(field, skills, day) {
  const weakest = [...fieldOf(field).skills].sort((a, b) => skills[a] - skills[b]).slice(0, 3);
  const tasks = weakest.map((skill, i) => {
    const tier = tierFor(skills[skill]);
    const options = TASKS[skill][tier];
    return {
      id: `${day}-${skill}`,
      skill,
      text: options[(day + i) % options.length],
      minutes: MINUTES[tier],
      xp: 20,
      tier
    };
  });
  const u = UNIVERSAL[day % UNIVERSAL.length];
  tasks.push({ id: `${day}-habit`, skill: u.skill, text: u.text, minutes: 5, xp: 20, tier: 0 });
  return tasks;
}
export {
  TIER_NAMES,
  dailyTasks
};
