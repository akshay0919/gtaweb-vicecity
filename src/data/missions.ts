import type { BuildingMeta } from '../types/game';

export const BUILDINGS: BuildingMeta[] = [
  {
    id: 'mission1',
    number: 1,
    buildingName: 'Glitch in the System',
    missionTitle: 'Glitch in the System',
    category: 'Python Debugging',
    difficulty: 'Easy',
    suggestedTime: '1 min',
    accentColor: 'cyan',
    shortTag: 'DEBUG',
    district: 'Vice-Dale Downtown',
    description:
      'Identify and fix two Python 3 errors in the reward calculation script so it prints 15.',
    instructions:
      'A system malfunction has corrupted the code responsible for calculating the total reward. Identify and fix the two errors to restore the system.',
    mapPosition: { x: 68, y: 49 },
  },
  {
    id: 'mission2',
    number: 2,
    buildingName: 'The Insider',
    missionTitle: 'The Insider',
    category: 'Code Tracing',
    difficulty: 'Easy',
    suggestedTime: '1 min',
    accentColor: 'pink',
    shortTag: 'TRACE',
    district: 'Kelly County',
    description: 'Predict the exact final values of an intercepted Python loop program.',
    instructions:
      'An undercover agent has intercepted a program that calculates secret mission points. Predict the final values before the system executes it.',
    mapPosition: { x: 34, y: 37 },
  },
  {
    id: 'mission3',
    number: 3,
    buildingName: 'Missing Blueprint',
    missionTitle: 'Missing Blueprint',
    category: 'Code Reconstruction',
    difficulty: 'Easy+',
    suggestedTime: '2 min',
    accentColor: 'sunset',
    shortTag: 'BLUEPRINT',
    district: 'Mariana County',
    description:
      'Reconstruct the incomplete Python program to sum all even numbers from 1 to n, inclusive.',
    instructions:
      'Reconstruct the incomplete program to calculate the sum of all even numbers from 1 to n, inclusive. Submit the three missing expressions in order.',
    mapPosition: { x: 44, y: 78 },
  },
  {
    id: 'mission4',
    number: 4,
    buildingName: 'Decode the Evidence',
    missionTitle: 'Decode the Evidence',
    category: 'Evidence Recovery',
    difficulty: 'Easy–Medium',
    suggestedTime: '4 min',
    accentColor: 'purple',
    shortTag: 'DECODE',
    district: 'Vice Metro Hub',
    description:
      'Solve three mini-challenges to recover encrypted fragments and decode the 5-letter access word.',
    instructions:
      'A confidential transmission has been divided into three encrypted fragments. Complete each mini-challenge to recover all three fragments and decode the secret access word.',
    mapPosition: { x: 52, y: 62 },
  },
  {
    id: 'mission5',
    number: 5,
    buildingName: 'Crack the Vault',
    missionTitle: 'Crack the Vault',
    category: 'Logic Deduction',
    difficulty: 'Medium',
    suggestedTime: '3 min',
    accentColor: 'pink',
    shortTag: 'VAULT',
    district: 'Vice Beach Strip',
    description: 'Use the five intelligence clues to break the four-digit digital vault lock.',
    instructions:
      'You have reached a locked digital vault secured by a four-digit passcode. Use the intelligence reports to break the lock. No hints are available.',
    mapPosition: { x: 88, y: 54 },
  },
  {
    id: 'mission6',
    number: 6,
    buildingName: 'Speed Run',
    missionTitle: 'Speed Run',
    category: 'Algorithms (O(N))',
    difficulty: 'Medium+',
    suggestedTime: '5 min',
    accentColor: 'sunset',
    shortTag: 'SPEED RUN',
    district: 'West Port Bay',
    description:
      'Write an O(N) Python 3 function speedRun(arr) for maximum consecutive successful connections.',
    instructions:
      'A surveillance system records binary network-connection results: 1 for success and 0 for failure. Write a Python 3 function to find the maximum number of consecutive successful connections.',
    mapPosition: { x: 25, y: 56 },
  },
  {
    id: 'mission7',
    number: 7,
    buildingName: 'The Hidden Evidence',
    missionTitle: 'The Hidden Evidence',
    category: 'Visual Decoding',
    difficulty: 'Easy',
    suggestedTime: '4 min',
    accentColor: 'cyan',
    shortTag: 'EVIDENCE',
    district: 'Lummox County Peak',
    description:
      'Inspect the intercepted 4×4 Neon City infrastructure grid and decode the four-digit passcode.',
    instructions:
      'An undercover agent has intercepted a snapshot of Neon City’s digital infrastructure. Examine the image and decode the four-digit security passcode using the access code sequence.',
    mapPosition: { x: 50, y: 12 },
  },
  {
    id: 'mission8',
    number: 8,
    buildingName: 'The Final Protocol',
    missionTitle: 'The Final Protocol',
    category: 'Flowchart Trace',
    difficulty: 'Easy',
    suggestedTime: '5 min',
    accentColor: 'purple',
    shortTag: 'PROTOCOL',
    district: 'Leonard County',
    description:
      'Trace the intercepted Neon City central command execution flowchart to predict the final output.',
    instructions:
      'You have successfully reached Neon City’s central command system. Trace the intercepted execution flowchart manually and submit the final number printed by the output box.',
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
