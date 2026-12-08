import type { BuildingMeta } from '../types/game';

export const BUILDINGS: BuildingMeta[] = [
  {
    id: 'mission1',
    number: 1,
    buildingName: 'Police HQ',
    missionTitle: 'Dispatch Firewall Breach',
    category: 'Code Debugging',
    difficulty: 'Easy',
    accentColor: 'cyan',
    shortTag: 'DEBUG',
    district: 'Vice-Dale Downtown',
    description: 'Debug simple Python, Java, and C snippets blocking police scanner relays.',
    instructions:
      'VCPD scanners run on three legacy scripts (Python, Java, C). Identify the exact bug or corrected output in each snippet to disable the precinct firewall.',
    mapPosition: { x: 68, y: 49 },
  },
  {
    id: 'mission2',
    number: 2,
    buildingName: 'Puzzle Park',
    missionTitle: 'Neon Grid Cipher',
    category: 'Logic Puzzle',
    difficulty: 'Easy',
    accentColor: 'pink',
    shortTag: 'LOGIC',
    district: 'Kelly County',
    description: 'Crack number sequences, visual patterns, and a 4x4 mini-Sudoku lock.',
    instructions:
      'Complete all three logic locks hidden inside Puzzle Park: a number sequence, a pattern matrix, and a 4x4 Vice Sudoku grid.',
    mapPosition: { x: 34, y: 37 },
  },
  {
    id: 'mission3',
    number: 3,
    buildingName: 'Detective Office',
    missionTitle: 'Surveillance Takedown',
    category: 'Observation Challenge',
    difficulty: 'Easy',
    accentColor: 'sunset',
    shortTag: 'RECON',
    district: 'Mariana County',
    description: 'Inspect the CCTV heist snapshot and answer rapid-fire field questions.',
    instructions:
      'Study the Vice City Vault CCTV frame carefully. Count the guards, note vehicle & bag colors, and spot the license code before answering.',
    mapPosition: { x: 44, y: 78 },
  },
  {
    id: 'mission4',
    number: 4,
    buildingName: 'Hacker Cafe',
    missionTitle: 'Midnight Terminal Sprint',
    category: 'Mini Coding',
    difficulty: 'Medium',
    accentColor: 'purple',
    shortTag: 'CODE',
    district: 'Vice Metro Hub',
    description: 'Solve 1st-year friendly coding problems: Palindrome, Prime, and Reverse Number.',
    instructions:
      'Write or complete logic for Palindrome Check, Prime Number Check, and Reverse Integer in JavaScript/Python-style pseudocode—or run live JS tests right in the terminal.',
    mapPosition: { x: 52, y: 62 },
  },
  {
    id: 'mission5',
    number: 5,
    buildingName: 'AI Studio',
    missionTitle: 'Prompt Syndicate',
    category: 'Prompt Engineering',
    difficulty: 'Creative',
    accentColor: 'pink',
    shortTag: 'PROMPT',
    district: 'Vice Beach Strip',
    description: 'Craft a production-grade AI prompt to build a Student Management System.',
    instructions:
      'Design the ultimate structured prompt to instruct an AI to generate a complete Student Management System (roles, database schema, API routes, UI, and constraints). Saved for judge scoring.',
    mapPosition: { x: 88, y: 54 },
  },
  {
    id: 'mission6',
    number: 6,
    buildingName: 'Escape Garage',
    missionTitle: 'Getaway Route Optimizer',
    category: 'Shortest Path Puzzle',
    difficulty: 'Medium',
    accentColor: 'sunset',
    shortTag: 'ROUTE',
    district: 'West Port Bay',
    description: 'Navigate an interactive street graph to find the fastest escape route.',
    instructions:
      'Click road nodes sequentially from Escape Garage (Start) to Vice Docks (Exit) to find the minimum total travel time while avoiding blocked police barricades.',
    mapPosition: { x: 25, y: 56 },
  },
  {
    id: 'mission7',
    number: 7,
    buildingName: 'Radio Tower',
    missionTitle: 'Frequency Intercept',
    category: 'Signal Decoding',
    difficulty: 'Medium',
    accentColor: 'cyan',
    shortTag: 'DECODE',
    district: 'Lummox County Peak',
    description: 'Decode encrypted transmissions across Binary, ASCII, Morse, and Caesar Cipher.',
    instructions:
      'Intercept four pirate radio bursts: convert Binary, ASCII codes, Morse code, and a shifted Caesar Cipher into the final vault passphrases.',
    mapPosition: { x: 50, y: 12 },
  },
  {
    id: 'mission8',
    number: 8,
    buildingName: 'Logic Lab',
    missionTitle: 'Hallucination Hunter',
    category: 'AI Hallucination',
    difficulty: 'Medium',
    accentColor: 'purple',
    shortTag: 'AI AUDIT',
    district: 'Leonard County',
    description: 'Audit a deceptive AI response and flag every factual & technical hallucination.',
    instructions:
      'Read the AI-generated briefing carefully. Select every statement that contains a fabricated fact, impossible complexity, or subtle technical hallucination.',
    mapPosition: { x: 65, y: 29 },
  },
  {
    id: 'vault',
    buildingName: 'Final Vault',
    missionTitle: 'Vice Central Reserve',
    category: 'Heist Extraction',
    difficulty: 'Final',
    accentColor: 'gold',
    shortTag: 'SUBMIT',
    district: 'Leonida Keys Fortress',
    description: 'Crack the Final Vault and submit your crew heist progress anytime.',
    instructions:
      'Ready to cash out? You can trigger Final Heist Submission at any point—whether you completed 3, 5, 7, or all 8 missions.',
    mapPosition: { x: 27, y: 89 },
  },
];

export function getCompletionEvaluation(progress: number): {
  rating: string;
  crewTitle: string;
  message: string;
  accent: string;
} {
  if (progress >= 100) {
    return {
      rating: 'Excellent',
      crewTitle: 'Legendary Crew',
      message: 'Every district system breached cleanly. Vice City belongs to your crew.',
      accent: 'text-[#ffd166]',
    };
  }
  if (progress >= 80) {
    return {
      rating: 'Excellent',
      crewTitle: 'Elite Crew',
      message: 'Near-flawless execution across Vice City. High-tier syndicate recognition.',
      accent: 'text-[#00f5d4]',
    };
  }
  if (progress >= 60) {
    return {
      rating: 'Good Attempt',
      crewTitle: 'Experienced Crew',
      message: 'Solid haul from the vault. Clean coordination under countdown pressure.',
      accent: 'text-[#ff2a85]',
    };
  }
  if (progress >= 40) {
    return {
      rating: 'Needs Improvement',
      crewTitle: 'Street Rookie',
      message: 'You escaped with a partial score, but major districts remain uncracked.',
      accent: 'text-[#ff7b00]',
    };
  }
  return {
    rating: 'Needs Improvement',
    crewTitle: 'Mission Failed',
    message: 'Too few systems breached before extraction. Regroup and sharpen your tactics.',
    accent: 'text-rose-400',
  };
}
