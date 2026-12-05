import { GENERATED_ROUNDS } from './generatedCases';
import { SITE_OF_SERVICE_ROUNDS } from './siteOfServiceCases';

export type CaseCategory = 'imaging' | 'surgery' | 'outpatient' | 'lab' | 'international';

export type AnomalyTag =
  | 'Same Insurer'
  | 'Cash Beats Insurance'
  | 'Medicare Markup'
  | 'Same Building'
  | 'Same City'
  | 'Site of Service'
  | 'Flight Arbitrage';

export type PriceRole = 'benchmark' | 'cash' | 'insurer' | 'sticker' | 'international';

export interface PricePoint {
  label: string;
  sublabel?: string;
  amount: number;
  role: PriceRole;
}

export interface SourceCitation {
  publication: string;
  title: string;
  year: string;
  note: string;
  url: string;
}

export interface HealthcareCase {
  id: string;
  slug: string;
  hospital: string;
  city: string;
  procedure: string;
  billingCode: string;
  category: CaseCategory;
  neutralCategory: string;
  anomalyTag: AnomalyTag;
  headlineStat: string;
  summary: string;
  prices: PricePoint[];
  source: SourceCitation;
}

export interface BinaryTrap {
  question: string;
  optionA: { id: string; label: string; sublabel: string };
  optionB: { id: string; label: string; sublabel: string };
  correctId: string;
  revealNote: string;
}

export interface FlightBreakdown {
  destination: string;
  flightCost: number;
  hotelNights: number;
  hotelCost: number;
  abroadProcedureCost: number;
  usProcedureCost: number;
}

export interface GameRound extends HealthcareCase {
  roundNumber: number;
  promptTitle: string;
  promptQuestion: string;
  revealTitle: string;
  anchorLabel: string;
  anchorPrice: number;
  targetLabel: string;
  targetPrice: number;
  sliderMin: number;
  sliderMax: number;
  sliderStep: number;
  sliderInitial: number;
  binaryTrap?: BinaryTrap;
  flightBreakdown?: FlightBreakdown;
  punchline: string;
}

const NYT_UPSHOT_2021_SOURCE: SourceCitation = {
  publication: 'The New York Times — The Upshot',
  title: 'Hospitals and Insurers Didn’t Want You to See These Prices. Here’s Why.',
  year: '2021',
  note: 'CMS Hospital Price Transparency Machine-Readable File (Aug 2021 investigation; facility anonymized by type).',
  url: 'https://www.nytimes.com/interactive/2021/08/22/upshot/hospital-prices.html',
};

const WSJ_2021_SOURCE: SourceCitation = {
  publication: 'The Wall Street Journal',
  title: 'How Much Does a C-Section Cost? At One Hospital, Anywhere From $6,241 to $60,584',
  year: '2021',
  note: 'CMS Hospital Price Transparency Machine-Readable File (Feb 2021 investigation; facility anonymized by type).',
  url: 'https://www.wsj.com/articles/how-much-does-a-c-section-cost-at-one-hospital-anywhere-from-6-241-to-60-584-11613051137',
};

const IFHP_KFF_SOURCE: SourceCitation = {
  publication: 'iFHP / Peterson-KFF Health System Tracker',
  title: 'International Federation of Health Plans Comparative Price Report',
  year: '2021',
  note: 'Cross-national commercial procedure price benchmarks compiled by iFHP and Peterson-KFF.',
  url: 'https://www.healthsystemtracker.org/brief/prices-for-common-medical-procedures-in-the-u-s-compared-to-other-countries/',
};

export const FLAGSHIP_ROUNDS: GameRound[] = [
  {
    id: 'milwaukee-wi-mri-same-insurer',
    slug: 'milwaukee-wi-mri-same-insurer',
    roundNumber: 1,
    hospital: 'Large Health System',
    city: 'Milwaukee, WI',
    procedure: 'MRI Scan',
    billingCode: 'Outpatient MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    anomalyTag: 'Same Insurer',
    headlineStat: '3.7× spread inside one insurer',
    summary:
      'Two UnitedHealthcare plans pay wildly different prices for the exact same MRI scan on the exact same machine at a large Milwaukee health system.',
    promptTitle: 'Two Plans, One Scanner in Milwaukee',
    promptQuestion:
      'At a large health system in Milwaukee, a UnitedHealthcare HMO plan pays $1,093 for an MRI. How much does a UnitedHealthcare PPO plan pay for the exact same scan?',
    revealTitle: 'Same Insurer, Same Scanner: 3.7× Spread',
    anchorLabel: 'UnitedHealthcare HMO',
    anchorPrice: 1093,
    targetLabel: 'UnitedHealthcare PPO',
    targetPrice: 4029,
    sliderMin: 500,
    sliderMax: 6500,
    sliderStep: 50,
    sliderInitial: 1500,
    prices: [
      {
        label: 'UnitedHealthcare HMO',
        sublabel: 'In-network negotiated rate',
        amount: 1093,
        role: 'benchmark',
      },
      {
        label: 'UnitedHealthcare PPO',
        sublabel: 'Same insurer, same MRI scanner',
        amount: 4029,
        role: 'insurer',
      },
    ],
    punchline:
      'Same facility, same MRI scanner, same insurance company — yet UnitedHealthcare PPO pays $4,029, which is 3.7× ($2,936 more than) UnitedHealthcare HMO.',
    source: NYT_UPSHOT_2021_SOURCE,
  },
  {
    id: 'jackson-ms-colonoscopy-cash-vs-insurer',
    slug: 'jackson-ms-colonoscopy-cash-vs-insurer',
    roundNumber: 2,
    hospital: 'Academic Medical Center',
    city: 'Jackson, MS',
    procedure: 'Diagnostic Colonoscopy',
    billingCode: 'CPT 45378',
    category: 'outpatient',
    neutralCategory: 'Surgical Care',
    anomalyTag: 'Cash Beats Insurance',
    headlineStat: '2.7× cash price with Aetna',
    summary:
      'Walking in uninsured and paying cash at an academic medical center in Jackson costs $782 — far less than Cigna’s or Aetna’s negotiated commercial rates.',
    promptTitle: 'Cash vs. Insurance in Jackson',
    promptQuestion:
      'An uninsured patient paying cash at an academic medical center in Jackson, MS pays $782 for a diagnostic colonoscopy (CPT 45378). What is Aetna’s in-network negotiated rate for the same procedure?',
    revealTitle: 'The Cash Paradox: 2.7× More With Aetna',
    anchorLabel: 'Uninsured Cash Price',
    anchorPrice: 782,
    targetLabel: 'Aetna In-Network',
    targetPrice: 2144,
    sliderMin: 400,
    sliderMax: 4000,
    sliderStep: 50,
    sliderInitial: 1200,
    binaryTrap: {
      question:
        'Before you guess the price: which costs LESS for a diagnostic colonoscopy at this Jackson academic medical center?',
      optionA: {
        id: 'aetna',
        label: 'Aetna In-Network Insurance',
        sublabel: 'Negotiated rate from a major national insurer',
      },
      optionB: {
        id: 'cash',
        label: 'Uninsured Cash Price',
        sublabel: 'Paying out of pocket without using insurance',
      },
      correctId: 'cash',
      revealNote:
        'Paying uninsured cash ($782) costs less than both Cigna and Aetna at this academic medical center. Handing over your insurance card before hitting your deductible can raise the bill — now guess Aetna’s negotiated rate.',
    },
    prices: [
      {
        label: 'Uninsured Cash Price',
        sublabel: 'Self-pay discounted rate',
        amount: 782,
        role: 'cash',
      },
      {
        label: 'Cigna In-Network',
        sublabel: 'Commercial negotiated rate',
        amount: 1463,
        role: 'insurer',
      },
      {
        label: 'Aetna In-Network',
        sublabel: 'Commercial negotiated rate',
        amount: 2144,
        role: 'insurer',
      },
    ],
    punchline:
      'Aetna’s negotiated rate ($2,144) is 2.7× the uninsured cash price ($782). If you haven’t met your deductible, using your insurance card costs an extra $1,362.',
    source: NYT_UPSHOT_2021_SOURCE,
  },
  {
    id: 'hollywood-fl-mri-medicare',
    slug: 'hollywood-fl-mri-medicare',
    roundNumber: 3,
    hospital: 'Public Regional Health System',
    city: 'Hollywood, FL',
    procedure: 'Outpatient MRI',
    billingCode: 'Outpatient MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    anomalyTag: 'Medicare Markup',
    headlineStat: '9.4× Medicare benchmark',
    summary:
      'Medicare reimburses $262 for an outpatient MRI at a South Florida public regional health system while major commercial plans pay $1,827 to $2,455.',
    promptTitle: 'Medicare vs. Commercial in South Florida',
    promptQuestion:
      'Medicare pays a public regional health system in Hollywood, FL $262 for an outpatient MRI. How much does Blue Cross pay the same facility for the identical scan?',
    revealTitle: 'The 9.4× Medicare Markup',
    anchorLabel: 'Medicare Benchmark',
    anchorPrice: 262,
    targetLabel: 'Blue Cross Negotiated',
    targetPrice: 2455,
    sliderMin: 200,
    sliderMax: 4000,
    sliderStep: 50,
    sliderInitial: 900,
    prices: [
      {
        label: 'Medicare Benchmark',
        sublabel: 'Federal fee schedule rate',
        amount: 262,
        role: 'benchmark',
      },
      {
        label: 'Cigna Negotiated',
        sublabel: 'Commercial in-network rate',
        amount: 1827,
        role: 'insurer',
      },
      {
        label: 'Humana Negotiated',
        sublabel: 'Commercial in-network rate',
        amount: 2148,
        role: 'insurer',
      },
      {
        label: 'Blue Cross Negotiated',
        sublabel: 'Commercial in-network rate',
        amount: 2455,
        role: 'insurer',
      },
    ],
    punchline:
      'Blue Cross pays $2,455 — 9.4× Medicare’s $262 benchmark. Even Cigna ($1,827) and Humana ($2,148) pay 7× to 8× Medicare for the same scan.',
    source: {
      ...NYT_UPSHOT_2021_SOURCE,
      publication: 'The New York Times — The Upshot / CHCF',
      note: 'CMS Hospital Price Transparency Machine-Readable File (Aug 2021 analysis; facility anonymized by type).',
    },
  },
  {
    id: 'san-francisco-ca-csection-same-building',
    slug: 'san-francisco-ca-csection-same-building',
    roundNumber: 4,
    hospital: 'Large Health System',
    city: 'San Francisco, CA',
    procedure: 'C-Section Delivery',
    billingCode: 'DRG 788',
    category: 'surgery',
    neutralCategory: 'Maternity & Delivery',
    anomalyTag: 'Same Building',
    headlineStat: '$54,343 spread in one building',
    summary:
      'Disclosed C-section rates inside one large San Francisco health system span a staggering 9.7× range from $6,241 to $60,584.',
    promptTitle: 'Same Delivery Room, Different Plan',
    promptQuestion:
      'At a large health system in San Francisco, the lowest negotiated rate for a C-section (DRG 788) is $6,241. What is the highest disclosed rate in the same building?',
    revealTitle: 'The $54,343 Delivery Room Gap',
    anchorLabel: 'Lowest Plan Rate',
    anchorPrice: 6241,
    targetLabel: 'Out-of-Network Plan Rate',
    targetPrice: 60584,
    sliderMin: 5000,
    sliderMax: 75000,
    sliderStep: 500,
    sliderInitial: 18000,
    prices: [
      {
        label: 'Lowest Plan Rate',
        sublabel: 'Lowest disclosed negotiated rate',
        amount: 6241,
        role: 'benchmark',
      },
      {
        label: 'Mid-Tier Commercial Plan',
        sublabel: 'Disclosed commercial rate',
        amount: 29257,
        role: 'insurer',
      },
      {
        label: 'High-Tier Commercial Plan',
        sublabel: 'Upper commercial negotiated rate',
        amount: 38264,
        role: 'insurer',
      },
      {
        label: 'Out-of-Network Plan Rate',
        sublabel: 'Highest disclosed commercial plan rate in building',
        amount: 60584,
        role: 'insurer',
      },
    ],
    punchline:
      'Two families delivering in adjacent rooms at the same San Francisco hospital can see a $54,343 difference — 9.7× from $6,241 to $60,584 for the exact same DRG 788 delivery.',
    source: WSJ_2021_SOURCE,
  },
  {
    id: 'knee-replacement-spain',
    slug: 'total-knee-replacement-us-vs-spain',
    roundNumber: 5,
    hospital: 'U.S. Hospitals vs. Spain',
    city: 'United States vs. Madrid, Spain',
    procedure: 'Total Knee Replacement',
    billingCode: 'DRG 470',
    category: 'international',
    neutralCategory: 'International Comparison',
    anomalyTag: 'Flight Arbitrage',
    headlineStat: '4.2× U.S. premium over Spain',
    summary:
      'A commercially insured Total Knee Replacement averages $28,184 in the U.S. versus $6,687 in Spain — leaving over $18,000 left over even after a week in Madrid.',
    promptTitle: 'Knee Replacement: U.S. vs. Spain',
    promptQuestion:
      'A Total Knee Replacement (DRG 470) averages $28,184 for commercially insured patients in the United States. What does the same surgery average in Spain?',
    revealTitle: 'Fly to Madrid & Still Pocket $18,197',
    anchorLabel: 'U.S. Commercial Average',
    anchorPrice: 28184,
    targetLabel: 'Spain Average Cost',
    targetPrice: 6687,
    sliderMin: 2000,
    sliderMax: 32000,
    sliderStep: 250,
    sliderInitial: 16000,
    flightBreakdown: {
      destination: 'Madrid, Spain',
      flightCost: 1200,
      hotelNights: 7,
      hotelCost: 2100,
      abroadProcedureCost: 6687,
      usProcedureCost: 28184,
    },
    prices: [
      {
        label: 'Spain Average',
        sublabel: 'International iFHP benchmark',
        amount: 6687,
        role: 'international',
      },
      {
        label: 'Germany Average',
        sublabel: 'International iFHP benchmark',
        amount: 10734,
        role: 'international',
      },
      {
        label: 'Switzerland Average',
        sublabel: 'International iFHP benchmark',
        amount: 20132,
        role: 'international',
      },
      {
        label: 'U.S. Commercial Average',
        sublabel: 'Employer-sponsored commercial avg',
        amount: 28184,
        role: 'insurer',
      },
    ],
    punchline:
      'At $6,687 in Spain, you could buy a $1,200 round-trip flight to Madrid, stay 7 nights in a hotel ($2,100), pay out of pocket for the surgery ($9,987 total), and still keep $18,197.',
    source: IFHP_KFF_SOURCE,
  },
  {
    id: 'boston-ma-mri-same-building',
    slug: 'boston-ma-mri-same-building',
    roundNumber: 6,
    hospital: 'Academic Medical Center',
    city: 'Boston, MA',
    procedure: 'MRI Scan',
    billingCode: 'Outpatient MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    anomalyTag: 'Same Building',
    headlineStat: '3.7× spread across major insurers',
    summary:
      'At a premier Boston academic medical center, Cigna pays $1,019 for an MRI while Aetna pays $3,101 and Humana pays $3,809.',
    promptTitle: 'Two Major Insurers in Boston',
    promptQuestion:
      'At an academic medical center in Boston, Cigna pays $1,019 for an outpatient MRI. What does Humana pay at the exact same facility?',
    revealTitle: '3.7× Spread Between Major Insurers',
    anchorLabel: 'Cigna Negotiated',
    anchorPrice: 1019,
    targetLabel: 'Humana Negotiated',
    targetPrice: 3809,
    sliderMin: 500,
    sliderMax: 6000,
    sliderStep: 50,
    sliderInitial: 1800,
    prices: [
      {
        label: 'Cigna Negotiated',
        sublabel: 'Commercial in-network rate',
        amount: 1019,
        role: 'insurer',
      },
      {
        label: 'Aetna Negotiated',
        sublabel: 'Commercial in-network rate',
        amount: 3101,
        role: 'insurer',
      },
      {
        label: 'Humana Negotiated',
        sublabel: 'Commercial in-network rate',
        amount: 3809,
        role: 'insurer',
      },
    ],
    punchline:
      'At this Boston academic medical center, Humana pays $3,809 for the exact same MRI that costs Cigna $1,019 — a $2,790 spread (3.7×) inside one building.',
    source: NYT_UPSHOT_2021_SOURCE,
  },
  {
    id: 'philadelphia-pa-pregnancy-test-cash',
    slug: 'philadelphia-pa-pregnancy-test-cash',
    roundNumber: 7,
    hospital: 'Academic Medical Center',
    city: 'Philadelphia, PA',
    procedure: 'Routine Pregnancy Test',
    billingCode: 'CPT 81025',
    category: 'lab',
    neutralCategory: 'Diagnostic & Lab',
    anomalyTag: 'Cash Beats Insurance',
    headlineStat: '9.3× cash price via insurer',
    summary:
      'A routine pregnancy test costs $10 cash at a Philadelphia academic medical center — yet New Jersey Blue Cross PPO pays $93 (9.3× the cash rate) for the identical lab test.',
    promptTitle: 'Routine Lab Test in Philadelphia',
    promptQuestion:
      'A routine pregnancy test (CPT 81025) costs $10 cash at an academic medical center in Philadelphia. What is New Jersey Blue Cross PPO’s negotiated rate?',
    revealTitle: '9.3× the Cash Rate for a $10 Test',
    anchorLabel: 'Uninsured Cash Price',
    anchorPrice: 10,
    targetLabel: 'NJ Blue Cross PPO',
    targetPrice: 93,
    sliderMin: 5,
    sliderMax: 150,
    sliderStep: 5,
    sliderInitial: 30,
    prices: [
      {
        label: 'Uninsured Cash Price',
        sublabel: 'Self-pay rate',
        amount: 10,
        role: 'cash',
      },
      {
        label: 'PA Blue Cross',
        sublabel: 'In-state negotiated rate',
        amount: 18,
        role: 'insurer',
      },
      {
        label: 'NJ Blue Cross HMO',
        sublabel: 'Out-of-state HMO negotiated rate',
        amount: 58,
        role: 'insurer',
      },
      {
        label: 'NJ Blue Cross PPO',
        sublabel: 'Out-of-state PPO negotiated rate',
        amount: 93,
        role: 'insurer',
      },
    ],
    punchline:
      'A basic $10 dipstick pregnancy test bills at $18 for PA Blue Cross, $58 for NJ Blue Cross HMO, and $93 for NJ Blue Cross PPO — 9.3× the cash price.',
    source: NYT_UPSHOT_2021_SOURCE,
  },
  {
    id: 'hip-replacement-international',
    slug: 'total-hip-replacement-international',
    roundNumber: 8,
    hospital: 'U.S. Hospitals vs. Peer Nations',
    city: 'United States vs. Spain & Australia',
    procedure: 'Total Hip Replacement',
    billingCode: 'DRG 470',
    category: 'international',
    neutralCategory: 'International Comparison',
    anomalyTag: 'Flight Arbitrage',
    headlineStat: '4.3× U.S. premium over Spain',
    summary:
      'U.S. commercial insurers pay an average of $29,067 for a Total Hip Replacement — 4.3× Spain’s $6,757 average and $9,583 above Australia.',
    promptTitle: 'Hip Replacement: U.S. vs. Spain',
    promptQuestion:
      'A Total Hip Replacement (DRG 470) averages $29,067 for privately insured patients in the United States. What does the same surgery average in Spain?',
    revealTitle: '4.3× U.S. Gap vs. Spain ($19,010 Saved After Flight)',
    anchorLabel: 'U.S. Private Average',
    anchorPrice: 29067,
    targetLabel: 'Spain Average',
    targetPrice: 6757,
    sliderMin: 2000,
    sliderMax: 34000,
    sliderStep: 250,
    sliderInitial: 16000,
    flightBreakdown: {
      destination: 'Madrid, Spain',
      flightCost: 1200,
      hotelNights: 7,
      hotelCost: 2100,
      abroadProcedureCost: 6757,
      usProcedureCost: 29067,
    },
    prices: [
      {
        label: 'Spain Average',
        sublabel: 'International iFHP benchmark',
        amount: 6757,
        role: 'international',
      },
      {
        label: 'Australia Average',
        sublabel: 'International iFHP benchmark',
        amount: 19484,
        role: 'international',
      },
      {
        label: 'U.S. Private Average',
        sublabel: 'Employer-sponsored commercial avg',
        amount: 29067,
        role: 'insurer',
      },
    ],
    punchline:
      'Spain averages $6,757 for a Total Hip Replacement versus $29,067 in the U.S. — even with a $1,200 flight and 7 nights in Madrid ($2,100), you would still save $19,010.',
    source: IFHP_KFF_SOURCE,
  },
];

export const GAME_ROUNDS: GameRound[] = FLAGSHIP_ROUNDS.slice(0, 5);

export const ALL_GAME_ROUNDS: GameRound[] = [
  ...FLAGSHIP_ROUNDS,
  ...GENERATED_ROUNDS,
  ...SITE_OF_SERVICE_ROUNDS,
];

export const ALL_CASES: HealthcareCase[] = [...ALL_GAME_ROUNDS];
