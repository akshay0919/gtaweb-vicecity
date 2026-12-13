export interface Round3Problem {
  problemNumber: number;
  title: string;
  statement: string;
}

export const ROUND3_PROBLEMS: Round3Problem[] = [
  {
    problemNumber: 1,
    title: 'AI Campus Helpdesk Copilot',
    statement:
      'Build an intelligent student helpdesk assistant with RAG over college academic policies, timetable FAQs, and fee deadlines. Include citation links for every generated answer, fallback escalation to a human coordinator when confidence is low, and a clean chat interface.',
  },
  {
    problemNumber: 2,
    title: 'Smart Emergency Blood & Donor Router',
    statement:
      'Design a real-time web platform connecting hospital blood banks with verified nearby donors. Support blood-group compatibility matching, urgency filtering, live request status tracking, and duplicate-request throttling to prevent spam alerts.',
  },
  {
    problemNumber: 3,
    title: 'Code Review & Bug Risk Analyzer',
    statement:
      'Create a developer tool where users paste a code snippet or PR diff and receive structured static + AI feedback covering security vulnerabilities, time-complexity bottlenecks, edge-case bugs, and copy-ready patched code.',
  },
  {
    problemNumber: 4,
    title: 'Adaptive Study Planner & Recall Coach',
    statement:
      'Build a personalized exam-prep companion that generates spaced-repetition revision schedules from syllabus topics and remaining days. Track mastery levels per topic and dynamically adjust daily workloads when a student falls behind.',
  },
  {
    problemNumber: 5,
    title: 'Accessible Sign-to-Text Classroom Bridge',
    statement:
      'Prototype a web accessibility tool that converts live typed or spoken instructor prompts into high-contrast visual captions, simplified bullet summaries, and quick-reply action buttons for hearing-impaired learners.',
  },
  {
    problemNumber: 6,
    title: 'Fake News & Claim Verification Lens',
    statement:
      'Develop a credibility checker that breaks a viral headline or paragraph into verifiable atomic claims, highlights sensational or manipulative phrasing, and outputs a transparent evidence checklist explaining why each claim appears reliable or suspicious.',
  },
  {
    problemNumber: 7,
    title: 'Zero-Waste Hostel Canteen Forecaster',
    statement:
      'Create a meal-demand prediction and pre-booking dashboard for campus hostels. Students opt in/out before cutoffs, kitchen staff view live plate counts and surplus alerts, and excess food can be flagged quickly for local NGO pickup.',
  },
  {
    problemNumber: 8,
    title: 'Interactive SQL Query Sandbox & Visualizer',
    statement:
      'Build an educational SQL playground that executes SELECT/JOIN/GROUP BY queries on sample datasets and visually animates step-by-step how rows are filtered, joined, grouped, and sorted so beginners understand query execution order.',
  },
  {
    problemNumber: 9,
    title: 'Smart Bus & Shuttle Crowd Tracker',
    statement:
      'Design a commuter app for campus shuttles showing live route stops, estimated arrival windows, seat occupancy indicators reported by riders/drivers, and instant alerts when a shuttle fills up or changes route.',
  },
  {
    problemNumber: 10,
    title: 'Resume-to-Role Skill Gap Matcher',
    statement:
      'Create a career readiness tool that parses a student resume against a target job description, scores overlapping vs. missing technical skills, suggests concrete mini-projects to close gaps, and rewrites weak bullet points with measurable impact.',
  },
  {
    problemNumber: 11,
    title: 'Phishing & Scam Link Inspector',
    statement:
      'Build a browser-safe URL & message analyzer that detects lookalike domains, suspicious redirects, urgency manipulation patterns, and exposed tracking parameters, showing users a plain-English risk breakdown before they click.',
  },
  {
    problemNumber: 12,
    title: 'Collaborative Lab Equipment Scheduler',
    statement:
      'Develop a conflict-free booking portal for university hardware labs and GPUs. Include quota limits per team, maintenance blackout windows, automatic waitlist promotion on cancellation, and QR check-in confirmation.',
  },
  {
    problemNumber: 13,
    title: 'Micro-Grid Energy Peak Load Optimizer',
    statement:
      'Create an interactive building energy dashboard visualizing solar generation, battery charge, and appliance loads across 24 hours. Recommend load-shifting schedules that minimize peak grid draw and cost under time-of-use tariffs.',
  },
  {
    problemNumber: 14,
    title: 'Multilingual Local Civic Issue Reporter',
    statement:
      'Build a citizen reporting portal where residents log potholes, water leaks, or broken streetlights with location tags, category auto-classification, duplicate-issue clustering, and a live resolution timeline.',
  },
  {
    problemNumber: 15,
    title: 'API Rate-Limit & Latency Chaos Tester',
    statement:
      'Design a lightweight web utility allowing developers to simulate burst traffic, timeout failures, and exponential backoff retries against mock endpoints while displaying p50/p95 latency charts and error-rate timelines.',
  },
  {
    problemNumber: 16,
    title: 'AI Meeting Action-Item & Owner Tracker',
    statement:
      'Create a workspace tool that transforms raw meeting transcripts or messy notes into structured decisions, assigned action items with owners and deadlines, unresolved open questions, and exportable Markdown summaries.',
  },
  {
    problemNumber: 17,
    title: 'Peer-to-Peer Textbook & Lab Kit Exchange',
    statement:
      'Build a trusted campus marketplace where seniors list semester textbooks, calculators, and electronics kits for lending or resale, featuring semester/course filters, condition badges, and handover confirmation codes.',
  },
  {
    problemNumber: 18,
    title: 'Visual Regex Builder & Live Debugger',
    statement:
      'Develop an interactive regular-expression workbench that explains every token in plain language, highlights capture groups live against test strings, warns about catastrophic backtracking patterns, and generates ready-to-use JS/Python code.',
  },
  {
    problemNumber: 19,
    title: 'Hospital Queue & Triage Slot Estimator',
    statement:
      'Design an outpatient clinic flow dashboard that prioritizes emergency symptoms, estimates live waiting times per doctor desk, notifies patients when their turn is within 10 minutes, and reduces waiting-room congestion.',
  },
  {
    problemNumber: 20,
    title: 'Carbon Footprint Commute & Trip Advisor',
    statement:
      'Create a route comparison app that estimates travel time, cost, and CO2 emissions across walking, cycling, metro, bus, and rideshare options, encouraging lower-emission daily campus commutes with crew milestones.',
  },
  {
    problemNumber: 21,
    title: 'Dataset Cleaner & Anomaly Profiler',
    statement:
      'Build a browser-based CSV profiling tool that automatically flags missing values, duplicate records, type mismatches, extreme outliers, and class imbalance, letting users preview and download a cleaned dataset.',
  },
  {
    problemNumber: 22,
    title: 'Split-Expense & Settlement Minimizer',
    statement:
      'Design a group expense tracker for hackathons and trips that calculates exact net balances and uses a debt-simplification algorithm to minimize the total number of peer-to-peer payment transfers needed to settle up.',
  },
  {
    problemNumber: 23,
    title: 'Focus Pomodoro & Distraction Telemetry Log',
    statement:
      'Create a deep-work session planner pairing customizable focus/break intervals with task tagging, session interruption logs, and weekly productivity heatmaps showing which time blocks yield the highest completion rate.',
  },
  {
    problemNumber: 24,
    title: 'Disaster Relief Shelter & Supply Locator',
    statement:
      'Build a resilient emergency coordination map displaying active relief shelters, remaining bed capacity, drinking-water/medical supply status, and offline-friendly SOS check-in cards for stranded citizens.',
  },
];

export function getRound3ProblemByNumber(problemNumber: number): Round3Problem | undefined {
  return ROUND3_PROBLEMS.find((p) => p.problemNumber === problemNumber);
}
