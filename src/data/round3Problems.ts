export interface Round3Problem {
  cardNumber: number;
  problemNumber: number;
  problemId: string;
  title: string;
  statement: string;
  objective: string;
  minimumRequirements: string[];
  expectedDemonstration: string;
}

export const ROUND3_CARD_COUNT = 15;

export const ROUND3_PROBLEMS: Round3Problem[] = [
  {
    cardNumber: 1,
    problemNumber: 1,
    problemId: 'PS-01',
    title: 'Emergency Dispatch',
    statement:
      'Multiple emergencies have been reported across Neon City, but the number of available response teams is limited. Traditional dispatch systems are struggling to prioritise incidents.',
    objective:
      'Develop a smart emergency-response management system that helps dispatch teams respond efficiently.',
    minimumRequirements: [
      'Register emergency incidents with location, type and severity.',
      'Prioritise incidents according to urgency.',
      'Recommend an available response team.',
      'Display incident status on a dashboard.',
    ],
    expectedDemonstration:
      'Show how the system prioritises and assigns resources when three emergencies are reported simultaneously.',
  },
  {
    cardNumber: 2,
    problemNumber: 2,
    problemId: 'PS-02',
    title: 'Gridlock Protocol',
    statement:
      'A disruption has left several intersections in Neon City severely congested. Fixed signal timings are no longer suitable because traffic demand varies between roads throughout the day.',
    objective:
      'Develop an adaptive traffic-management system that helps reduce congestion at simulated intersections.',
    minimumRequirements: [
      'Accept traffic density data from multiple approaches.',
      'Identify congestion and recommend signal timings within a defined cycle.',
      'Display current and recommended timings.',
      'Update the recommendations as traffic conditions change.',
    ],
    expectedDemonstration:
      'Demonstrate how the system responds when traffic density changes at an intersection.',
  },
  {
    cardNumber: 3,
    problemNumber: 3,
    problemId: 'PS-03',
    title: 'Ghost in the Grid',
    statement:
      "Unusual activity has been detected in Neon City's digital infrastructure. Security analysts must review large volumes of login records to distinguish ordinary activity from behaviour that warrants investigation.",
    objective:
      'Develop a defensive security-monitoring system that identifies suspicious activity in fictional login records.',
    minimumRequirements: [
      'Load or generate synthetic authentication records.',
      'Detect repeated login failures and another type of unusual activity.',
      'Assign risk levels to suspicious events.',
      'Display flagged records and the reasons for alerts.',
    ],
    expectedDemonstration:
      'Demonstrate how the system distinguishes normal login activity from suspicious events.',
  },
  {
    cardNumber: 4,
    problemNumber: 4,
    problemId: 'PS-04',
    title: 'Operation Blackout',
    statement:
      'A major simulated power outage has left Neon City dependent on limited backup capacity. Essential service facilities, public buildings and businesses are competing for the remaining supply.',
    objective:
      'Develop a simulated power-allocation system that helps Neon City distribute limited backup power efficiently.',
    minimumRequirements: [
      'Record available power capacity and building demand.',
      'Recognise the priority of different facilities.',
      'Recommend allocations within available capacity and individual demand.',
      'Display unmet demand and update the allocation when capacity changes.',
    ],
    expectedDemonstration:
      'Demonstrate how the allocation changes when available backup power decreases.',
  },
  {
    cardNumber: 5,
    problemNumber: 5,
    problemId: 'PS-05',
    title: 'The Supply Drop',
    statement:
      'Several districts urgently require essential supplies, but the central warehouse cannot fulfil every request. The distribution team must ensure limited stock reaches the areas that need it most.',
    objective:
      'Develop an inventory and distribution system that helps manage competing requests for essential supplies.',
    minimumRequirements: [
      'Register available stock and district supply requests.',
      'Prioritise requests based on urgency.',
      'Recommend allocations without exceeding stock or requested quantities.',
      'Track fulfilled requests, remaining inventory and shortages.',
    ],
    expectedDemonstration:
      'Demonstrate how supplies are distributed when demand exceeds available stock, then update the stock.',
  },
  {
    cardNumber: 6,
    problemNumber: 6,
    problemId: 'PS-06',
    title: 'The Corrupted Archive',
    statement:
      "A system failure has corrupted Neon City's municipal records. Duplicate entries, missing information and inconsistent formats are making the database unreliable.",
    objective:
      'Develop a data-cleaning system that helps city administrators recover reliable information from messy records.',
    minimumRequirements: [
      'Accept a sample dataset and display its original records.',
      'Identify duplicated, incomplete and inconsistently formatted records.',
      'Apply or propose traceable corrections without inventing unknown values.',
      'Present the cleaned data and a before-and-after quality summary.',
    ],
    expectedDemonstration:
      'Demonstrate how the system processes a dataset containing a mixture of data-quality issues.',
  },
  {
    cardNumber: 7,
    problemNumber: 7,
    problemId: 'PS-07',
    title: 'Safe Passage',
    statement:
      'Flooding in a fictional district of Neon City has made several roads unavailable. Residents need a way to determine whether they can reach a designated shelter as road conditions change.',
    objective:
      'Develop a simulated route-planning system that helps identify feasible routes to designated shelters.',
    minimumRequirements: [
      'Represent a fictional network of roads and locations.',
      'Allow selection of an origin and shelter and changes to road status.',
      'Recommend a route that respects road closures and hazard constraints.',
      'Display the route and its cost, or indicate that no route is available.',
    ],
    expectedDemonstration:
      'Demonstrate how the recommended route changes when a road becomes unavailable.',
  },
  {
    cardNumber: 8,
    problemNumber: 8,
    problemId: 'PS-08',
    title: 'Operation Truth Seeker',
    statement:
      'Conflicting announcements about city services are spreading across Neon City. The city information desk needs to assess claims using a reference set of fictional official statements.',
    objective:
      'Develop an information-verification system that evaluates claims against available fictional official announcements.',
    minimumRequirements: [
      'Accept reference announcements and claims for review.',
      'Identify evidence relevant to each claim.',
      'Classify claims as supported, contradicted or unverified.',
      'Display the supporting evidence and explain the assessment.',
    ],
    expectedDemonstration:
      'Demonstrate how the system evaluates claims that are supported, contradicted or not addressed by the references.',
  },
  {
    cardNumber: 9,
    problemNumber: 9,
    problemId: 'PS-09',
    title: 'Checkpoint Overflow',
    statement:
      'Public service centres across Neon City are experiencing uneven crowds. Some centres have shorter queues but serve visitors more slowly, making it difficult to choose where to go.',
    objective:
      'Develop a queue-management system that helps visitors identify a suitable public service centre.',
    minimumRequirements: [
      'Track queue lengths, service capacity and centre availability.',
      'Estimate expected waiting times.',
      'Recommend an available centre based on relevant conditions.',
      'Display comparable waiting times and update recommendations when queues change.',
    ],
    expectedDemonstration:
      'Demonstrate how the recommended centre changes when waiting conditions change.',
  },
  {
    cardNumber: 10,
    problemNumber: 10,
    problemId: 'PS-10',
    title: 'Cloud Under Pressure',
    statement:
      "Neon City's cloud infrastructure is experiencing unpredictable workloads. Some services are nearly overloaded while others have unused resources.",
    objective:
      'Develop a cloud-resource monitoring system that recommends efficient capacity adjustments in a simulated cloud environment.',
    minimumRequirements: [
      'Display simulated resource-utilisation metrics for multiple services.',
      'Identify overloaded and underutilised services.',
      'Recommend appropriate capacity adjustments with reasons.',
      'Show the estimated effect and update recommendations when workloads change.',
    ],
    expectedDemonstration:
      'Demonstrate how the system responds when the workload of a cloud service increases or decreases.',
  },
  {
    cardNumber: 11,
    problemNumber: 11,
    problemId: 'PS-11',
    title: 'Neon City: Red Alert',
    statement:
      'Environmental sensors across Neon City are reporting abnormal readings. Operators must understand which districts require attention and whether conditions are changing over time.',
    objective:
      'Develop an environmental-monitoring system that helps city operators detect and understand abnormal readings.',
    minimumRequirements: [
      'Accept readings from multiple districts and at least two sensor types.',
      'Identify readings outside declared demonstration-only limits.',
      'Display alert severity and the reason for each alert.',
      'Present reading trends and update alerts when conditions change.',
    ],
    expectedDemonstration:
      'Demonstrate how the system detects a new abnormal sensor reading and communicates the alert.',
  },
  {
    cardNumber: 12,
    problemNumber: 12,
    problemId: 'PS-12',
    title: 'Lost in the City',
    statement:
      "Neon City's lost-and-found desk is overwhelmed with reports of missing and recovered belongings. Descriptions vary and some details are incomplete, making manual matching difficult.",
    objective:
      'Develop a lost-and-found matching system that helps operators identify potential matches between item reports.',
    minimumRequirements: [
      'Register lost and found item reports.',
      'Compare available item descriptions and attributes.',
      'Rank potential matches and explain the basis for the match.',
      'Allow matches to be reviewed and flag weak or unavailable matches.',
    ],
    expectedDemonstration:
      'Demonstrate how the system identifies plausible matches from several lost and found reports.',
  },
  {
    cardNumber: 13,
    problemNumber: 13,
    problemId: 'PS-13',
    title: 'Broken City',
    statement:
      "Complaints about damaged roads, broken streetlights and waste accumulation are flooding Neon City's municipal offices. Different residents may report the same issue in different words.",
    objective:
      'Develop a civic-complaint management system that helps municipal staff organise and resolve public infrastructure issues.',
    minimumRequirements: [
      'Accept fictional civic complaints.',
      'Categorise reported issues.',
      'Identify potential duplicate complaints.',
      'Prioritise issues and track resolution status without losing distinct reports.',
    ],
    expectedDemonstration:
      'Demonstrate how the system handles related and unrelated complaints and updates their status.',
  },
  {
    cardNumber: 14,
    problemNumber: 14,
    problemId: 'PS-14',
    title: 'The Silent Witness',
    statement:
      'Several reports describe the same fictional technical incident, but the information is scattered, out of order and occasionally contradictory. The documentation team needs to understand what occurred.',
    objective:
      'Develop an incident-report analysis system that reconstructs a reliable timeline from fragmented information.',
    minimumRequirements: [
      'Accept multiple fictional reports.',
      'Extract the provided event details, locations and times.',
      'Organise events chronologically and mark unknown times.',
      'Flag conflicts or duplicates and retain references to the source reports.',
    ],
    expectedDemonstration:
      'Demonstrate how the system reconstructs a timeline from unordered and partly inconsistent reports.',
  },
  {
    cardNumber: 15,
    problemNumber: 15,
    problemId: 'PS-15',
    title: 'The Last Command',
    statement:
      "Neon City's central command must coordinate multiple recovery operations under tight deadlines. Some urgent tasks cannot begin until prerequisite work is completed, and delays can disrupt the entire plan.",
    objective:
      'Develop a mission-planning system that helps central command organise recovery tasks efficiently.',
    minimumRequirements: [
      'Register tasks with priorities and prerequisite relationships.',
      'Identify ready, blocked and completed tasks.',
      'Recommend a feasible order that respects dependencies and priorities.',
      'Update the plan when task progress or dependencies change.',
    ],
    expectedDemonstration:
      'Demonstrate how the system adjusts its plan when a prerequisite task is completed or delayed.',
  },
];

export function getRound3ProblemByNumber(problemNumber: number): Round3Problem | undefined {
  return ROUND3_PROBLEMS.find((p) => p.problemNumber === problemNumber);
}

export function getRound3ProblemById(problemId: string): Round3Problem | undefined {
  return ROUND3_PROBLEMS.find((p) => p.problemId === problemId);
}
