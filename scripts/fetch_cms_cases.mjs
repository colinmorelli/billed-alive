#!/usr/bin/env node
/**
 * Fetches 100% REAL, publicly auditable U.S. hospital pricing data from:
 *   1. CMS Medicare Inpatient Hospitals - by Provider and Service (CY 2024 latest)
 *   2. CMS Medicare Outpatient Hospitals - by Provider and Service (CY 2024 latest)
 *   3. DoltHub Hospital Price Transparency (CMS Hospital MRF filings)
 *
 * Curates 95 diverse, verified, spoiler-free GameRound scenarios and writes
 * src/data/generatedCases.ts.
 *
 * Every single dollar figure comes verbatim (rounded to whole dollars) from
 * official public API responses — zero fabricated numbers.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'src', 'data', 'generatedCases.ts');

// Official CY 2024 "latest" CMS Data API endpoints (verified via https://data.cms.gov/data.json)
const CMS_INPATIENT_API =
  'https://data.cms.gov/data-api/v1/dataset/690ddc6c-2767-4618-b277-420ffb2bf27c/data';
const CMS_INPATIENT_URL =
  'https://data.cms.gov/provider-summary-by-type-of-service/medicare-inpatient-hospitals/medicare-inpatient-hospitals-by-provider-and-service';

const CMS_OUTPATIENT_API =
  'https://data.cms.gov/data-api/v1/dataset/ccbc9a44-40d4-46b4-a709-5caa59212e50/data';
const CMS_OUTPATIENT_URL =
  'https://data.cms.gov/provider-summary-by-type-of-service/medicare-outpatient-hospitals/medicare-outpatient-hospitals-by-provider-and-service';

const DOLTHUB_API =
  'https://www.dolthub.com/api/v1alpha1/dolthub/hospital-price-transparency/master';
const DOLTHUB_URL =
  'https://www.dolthub.com/repositories/dolthub/hospital-price-transparency';

// Flagship IDs/slugs from src/data/cases.ts so we never collide
const RESERVED_IDS = new Set([
  'aurora-mri',
  'ummc-colonoscopy',
  'memorial-regional-mri',
  'sutter-cpmc-csection',
  'knee-replacement-spain',
  'mass-general-mri',
  'penn-pregnancy-test',
  'hip-replacement-international',
]);

// Relatable Inpatient MS-DRGs (CY 2024 CMS)
const INPATIENT_DRGS = [
  {
    code: '470',
    procedure: 'Major Hip or Knee Replacement',
    shortName: 'Joint Replacement',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
  {
    code: '460',
    procedure: 'Spinal Fusion Surgery',
    shortName: 'Spinal Fusion',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
  {
    code: '481',
    procedure: 'Hip & Femur Fracture Surgery',
    shortName: 'Hip Fracture Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
  {
    code: '330',
    procedure: 'Major Bowel Surgery',
    shortName: 'Bowel Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
  {
    code: '236',
    procedure: 'Coronary Artery Bypass Surgery',
    shortName: 'Heart Bypass',
    category: 'surgery',
    neutralCategory: 'Cardiac Care',
  },
  {
    code: '219',
    procedure: 'Heart Valve Surgery',
    shortName: 'Heart Valve Surgery',
    category: 'surgery',
    neutralCategory: 'Cardiac Care',
  },
  {
    code: '242',
    procedure: 'Permanent Pacemaker Implant',
    shortName: 'Pacemaker Implant',
    category: 'surgery',
    neutralCategory: 'Cardiac Care',
  },
  {
    code: '280',
    procedure: 'Heart Attack Hospitalization',
    shortName: 'Heart Attack Care',
    category: 'outpatient',
    neutralCategory: 'Cardiac Care',
  },
  {
    code: '291',
    procedure: 'Heart Failure Hospitalization',
    shortName: 'Heart Failure Stay',
    category: 'outpatient',
    neutralCategory: 'Cardiac Care',
  },
  {
    code: '309',
    procedure: 'Cardiac Arrhythmia Admission',
    shortName: 'Arrhythmia Care',
    category: 'outpatient',
    neutralCategory: 'Cardiac Care',
  },
  {
    code: '313',
    procedure: 'Chest Pain Hospital Admission',
    shortName: 'Chest Pain Stay',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '193',
    procedure: 'Pneumonia Hospitalization',
    shortName: 'Pneumonia Stay',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '871',
    procedure: 'Severe Sepsis Hospitalization',
    shortName: 'Sepsis Treatment',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '064',
    procedure: 'Stroke & Brain Hemorrhage Care',
    shortName: 'Stroke Care',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '378',
    procedure: 'Gastrointestinal Bleed Admission',
    shortName: 'GI Bleed Care',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '682',
    procedure: 'Kidney Failure Hospitalization',
    shortName: 'Kidney Failure Stay',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '603',
    procedure: 'Cellulitis Skin Infection Stay',
    shortName: 'Skin Infection Stay',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '189',
    procedure: 'Respiratory Failure Admission',
    shortName: 'Respiratory Failure',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '392',
    procedure: 'Digestive Disorder Admission',
    shortName: 'Digestive Care Stay',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '690',
    procedure: 'Kidney & Urinary Infection Stay',
    shortName: 'UTI Hospital Stay',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
];

// Relatable Outpatient APCs (CY 2024 CMS)
const OUTPATIENT_APCS = [
  {
    code: '8011',
    procedure: 'Emergency Observation Stay',
    shortName: 'ER Observation Visit',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
  },
  {
    code: '5313',
    procedure: 'Outpatient Colonoscopy Procedure',
    shortName: 'Colonoscopy Procedure',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
  },
  {
    code: '5302',
    procedure: 'Upper GI Endoscopy',
    shortName: 'Upper Endoscopy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
  },
  {
    code: '5361',
    procedure: 'Outpatient Laparoscopic Surgery',
    shortName: 'Laparoscopic Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
  {
    code: '5114',
    procedure: 'Outpatient Orthopedic Surgery',
    shortName: 'Orthopedic Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
  {
    code: '5193',
    procedure: 'Outpatient Coronary Stent Procedure',
    shortName: 'Coronary Stent',
    category: 'surgery',
    neutralCategory: 'Cardiac Care',
  },
  {
    code: '5223',
    procedure: 'Outpatient Pacemaker Procedure',
    shortName: 'Outpatient Pacemaker',
    category: 'surgery',
    neutralCategory: 'Cardiac Care',
  },
  {
    code: '5491',
    procedure: 'Outpatient Cataract Eye Surgery',
    shortName: 'Cataract Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
  {
    code: '5072',
    procedure: 'Outpatient Biopsy & Excision',
    shortName: 'Outpatient Biopsy',
    category: 'lab',
    neutralCategory: 'Diagnostic & Lab',
  },
  {
    code: '5375',
    procedure: 'Outpatient Kidney Stone Procedure',
    shortName: 'Urology Procedure',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
  {
    code: '5092',
    procedure: 'Outpatient Breast Surgery',
    shortName: 'Breast Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
  },
];

// DoltHub Hospital MRF CPT procedures (real payer-negotiated rates & cash prices)
const DOLTHUB_CPTS = [
  {
    code: '70553',
    billingCode: 'CPT 70553',
    procedure: 'Brain MRI (With & Without Contrast)',
    shortName: 'Brain MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minReasonable: 250,
    maxReasonable: 16000,
  },
  {
    code: '73721',
    billingCode: 'CPT 73721',
    procedure: 'Knee MRI Scan',
    shortName: 'Knee MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minReasonable: 200,
    maxReasonable: 12000,
  },
  {
    code: '72148',
    billingCode: 'CPT 72148',
    procedure: 'Lower Back (Lumbar) MRI',
    shortName: 'Lumbar Spine MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minReasonable: 200,
    maxReasonable: 12000,
  },
  {
    code: '74177',
    billingCode: 'CPT 74177',
    procedure: 'Abdomen & Pelvis CT Scan',
    shortName: 'Abdominal CT Scan',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minReasonable: 200,
    maxReasonable: 14000,
  },
  {
    code: '70450',
    billingCode: 'CPT 70450',
    procedure: 'Head CT Scan',
    shortName: 'Head CT Scan',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minReasonable: 150,
    maxReasonable: 10000,
  },
  {
    code: '99284',
    billingCode: 'CPT 99284',
    procedure: 'Level 4 Emergency Room Visit',
    shortName: 'Level 4 ER Visit',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
    minReasonable: 250,
    maxReasonable: 12000,
  },
  {
    code: '99285',
    billingCode: 'CPT 99285',
    procedure: 'Level 5 Emergency Room Visit',
    shortName: 'Level 5 ER Visit',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
    minReasonable: 350,
    maxReasonable: 16000,
  },
  {
    code: '45378',
    billingCode: 'CPT 45378',
    procedure: 'Diagnostic Colonoscopy',
    shortName: 'Colonoscopy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    minReasonable: 300,
    maxReasonable: 14000,
  },
  {
    code: '93306',
    billingCode: 'CPT 93306',
    procedure: 'Complete Echocardiogram',
    shortName: 'Echocardiogram',
    category: 'imaging',
    neutralCategory: 'Cardiac Care',
    minReasonable: 200,
    maxReasonable: 10000,
  },
  {
    code: '59510',
    billingCode: 'CPT 59510',
    procedure: 'Cesarean (C-Section) Delivery',
    shortName: 'C-Section Delivery',
    category: 'surgery',
    neutralCategory: 'Maternity & Delivery',
    minReasonable: 1500,
    maxReasonable: 65000,
  },
  {
    code: '59400',
    billingCode: 'CPT 59400',
    procedure: 'Vaginal Childbirth Delivery',
    shortName: 'Vaginal Delivery',
    category: 'surgery',
    neutralCategory: 'Maternity & Delivery',
    minReasonable: 1200,
    maxReasonable: 45000,
  },
  {
    code: '44970',
    billingCode: 'CPT 44970',
    procedure: 'Laparoscopic Appendectomy',
    shortName: 'Appendectomy',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minReasonable: 1200,
    maxReasonable: 55000,
  },
  {
    code: '80053',
    billingCode: 'CPT 80053',
    procedure: 'Comprehensive Metabolic Blood Panel',
    shortName: 'Metabolic Blood Panel',
    category: 'lab',
    neutralCategory: 'Diagnostic & Lab',
    minReasonable: 15,
    maxReasonable: 1200,
  },
  {
    code: '77067',
    billingCode: 'CPT 77067',
    procedure: 'Screening Mammogram',
    shortName: 'Screening Mammogram',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minReasonable: 60,
    maxReasonable: 2500,
  },
];

// Helpers
function fmtUSD(n) {
  return '$' + Math.round(n).toLocaleString('en-US');
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const UPPER_ACRONYMS = new Set([
  'UCSF',
  'UCLA',
  'USC',
  'NYU',
  'UPMC',
  'UVA',
  'UF',
  'UT',
  'HCA',
  'MUSC',
  'OHSU',
  'UNC',
  'UMC',
  'UMMC',
  'UAB',
  'IU',
  'OU',
  'KU',
  'OSF',
  'SSM',
  'RWJ',
  'MCG',
  'LIJ',
  'CAMC',
  'MD',
  'II',
  'III',
  'ER',
  'ICU',
  'MRI',
  'CT',
  'GI',
  'UTI',
]);

const LOWER_WORDS = new Set(['of', 'and', 'at', 'the', 'in', 'for', 'on', 'by']);

function cleanName(raw) {
  if (!raw) return '';
  let s = String(raw).trim().replace(/\s+/g, ' ');
  // Remove trailing LLC / LLP / LP / Inc / Corp clutter and CMS 50-char truncated single trailing letter
  s = s
    .replace(/,?\s*\b(LLC|LLP|LP|L\.L\.C\.?|L\.L\.P\.?|INC\.?|CORP\.?)\b\.?$/i, '')
    .replace(/\s+[A-Z]$/, '')
    .trim();
  const isAllCaps = s === s.toUpperCase() && /[A-Z]/.test(s);
  const words = s.split(' ');
  return words
    .map((w, idx) => {
      const bare = w.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
      if (UPPER_ACRONYMS.has(bare)) return w.toUpperCase();
      if (bare === 'TRISTAR') return 'TriStar';
      if (idx > 0 && LOWER_WORDS.has(w.toLowerCase())) return w.toLowerCase();
      if (isAllCaps) {
        return w
          .toLowerCase()
          .replace(/(^|[-/(&])([a-z])/g, (_, p1, p2) => p1 + p2.toUpperCase());
      }
      if (idx > 0 && (w === 'Of' || w === 'And' || w === 'At' || w === 'The')) {
        return w.toLowerCase();
      }
      return w;
    })
    .join(' ')
    .replace(/\bSt\b(?!\.)/g, 'St.')
    .replace(/\bMt\b(?!\.)/g, 'Mt.');
}

function cleanCity(raw) {
  if (!raw) return '';
  const s = String(raw).trim().replace(/\s+/g, ' ');
  return s
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (_, p1, p2) => p1 + p2.toUpperCase())
    .replace(/\bSt\b(?!\.)/g, 'St.')
    .replace(/\bFt\b(?!\.)/g, 'Ft.');
}

function shortHospital(name) {
  let s = name
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s*[-–]\s*(Main Campus|Hospital|Medical Center).*$/i, '')
    .trim();
  if (s.length <= 34) return s;
  s = s
    .replace(/Regional Medical Center/i, 'Regional')
    .replace(/University Medical Center/i, 'Univ. Med. Ctr.')
    .replace(/Medical Center/i, 'Med. Ctr.')
    .replace(/Surgical Hospital/i, 'Surgical')
    .replace(/Community Hospital/i, 'Community')
    .replace(/Memorial Hospital/i, 'Memorial')
    .replace(/Health System/i, 'Health')
    .trim();
  if (s.length <= 36) return s;
  const cut = s.slice(0, 36);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 18 ? cut.slice(0, lastSpace) : cut).replace(/[,&\-–]+$/, '').trim();
}

/**
 * Deterministic facility-category classifier mapping any real CMS/DoltHub
 * hospital name to a clean, descriptive facility category (removing all
 * specific institution, brand, system, saint, and university proper names).
 */
function classifyFacility(rawName) {
  const s = String(rawName || '').trim();
  if (/\b(cancer|oncology|moffitt|md anderson|sloan kettering|dana-farber)\b/i.test(s)) {
    return 'Specialty Cancer Center';
  }
  if (/\b(heart hospital|cardiac hospital)\b/i.test(s)) {
    return 'Specialty Heart Hospital';
  }
  if (/\b(ortho|orthopedic|spine)\b/i.test(s)) {
    return 'Specialty Orthopedic Hospital';
  }
  if (/\b(surgical|surgery)\b/i.test(s)) {
    return 'Specialty Surgical Hospital';
  }
  if (/\b(children|pediatric|women'?s)\b/i.test(s)) {
    return 'Pediatric & Women’s Hospital';
  }
  if (
    /\b(university|univ\b|nyu|langone|upmc|montefiore|cedars-sinai|froedtert|northwestern|jefferson|mcg\b|unm\b|ou health|stanford|johns hopkins|mayo clinic|brigham|mass general|ucsf|ucla|mount sinai|cleveland clinic|rwj|robert wood johnson|temple\b|shands|barnes-jewish|vanderbilt|emory|duke\b|yale\b)\b/i.test(
      s
    )
  ) {
    return 'Academic Medical Center';
  }
  if (
    /\b(denver health|grady|harlem hospital|los angeles general|metrohealth|parkland|county hospital|bronxcare|safety[- ]net|public hospital|cook county|bellevue|zuckerberg|san francisco general|harris health|jackson memorial)\b/i.test(
      s
    )
  ) {
    return 'Public Safety-Net Hospital';
  }
  if (/\b(kaiser)\b/i.test(s)) {
    return 'Integrated Health System';
  }
  if (
    /\b(hca\b|medical city|tristar|lewisgale|henrico doctors|merit health|lovelace|wesley medical|menorah medical|research medical|trident medical|portsmouth regional|eastern idaho|mountain view|timpanogos|alaska regional|regional.*san jose|flowers hospital|doctors hospital|grandview medical|henderson hospital|northern nevada|national park medical|canyon vista|tenet|steward|prime healthcare|community health systems)\b/i.test(
      s
    )
  ) {
    return 'For-Profit Health System';
  }
  if (
    /\b(baptist|bon secours|chi\b|christus|providence|sacred heart|saint\b|st\.\s|methodist|sinai|mercy|adventhealth|ascension|lutheran|catholic|presbyterian|baylor|samaritan|dignity|franciscan|trinity health|commonspirit|mercyhealth)\b/i.test(
      s
    )
  ) {
    return 'Faith-Based Health System';
  }
  if (
    /\b(abbott|sutter|mills-peninsula|swedish medical|kettering|northern light|charleston area|queen'?s medical|roper hospital|tucson medical|southeast health|hillcrest medical|asante|wellstar|health system|intermountain|banner|atrium|northwell|ochsner|geisinger|forrest general|aurora|spectrum|advocate|corewell|sentara|novant|inova|pie?dmont|memorial hermann|utah valley|sharp\b|scripps)\b/i.test(
      s
    )
  ) {
    return 'Large Health System';
  }
  if (/\b(regional|medical center)\b/i.test(s)) {
    return 'Regional Medical Center';
  }
  return 'Community Hospital';
}

function pairFacilityLabels(lowCat, highCat) {
  if (lowCat !== highCat) {
    return {
      lowLabel: lowCat,
      highLabel: highCat,
      sameCategory: false,
      lowPromptRef: withArticle(lowCat.toLowerCase()),
      highPromptRef: withArticle(highCat.toLowerCase()),
    };
  }
  return {
    lowLabel: `${lowCat} A`,
    highLabel: `${highCat} B`,
    sameCategory: true,
    lowPromptRef: `one ${lowCat.toLowerCase()}`,
    highPromptRef: `another ${highCat.toLowerCase()}`,
  };
}

function formatProcInline(proc) {
  return proc
    .toLowerCase()
    .replace(/\bmri\b/g, 'MRI')
    .replace(/\bct\b/g, 'CT')
    .replace(/\bgi\b/g, 'GI')
    .replace(/\ber\b/g, 'ER')
    .replace(/\buti\b/g, 'UTI')
    .replace(/\bc-section\b/g, 'C-section');
}

function withArticle(phrase) {
  const trimmed = phrase.trim();
  // Use "an" for vowel sounds & spoken-vowel acronyms (MRI, ER), "a" for "u" sounding like "yoo" (urology, urinary)
  if (/^(urolog|urinar|united|univ)/i.test(trimmed)) return `a ${trimmed}`;
  if (/^([aeiou]|mri\b|er\b)/i.test(trimmed)) return `an ${trimmed}`;
  return `a ${trimmed}`;
}

function cleanPayerName(raw) {
  if (!raw) return null;
  const s = String(raw).trim().replace(/\s+/g, ' ');
  const upper = s.toUpperCase();
  if (upper === 'CASH' || upper === 'CASH PRICE' || upper === 'SELF PAY' || upper === 'SELF-PAY') {
    return 'Uninsured Cash Price';
  }
  if (/\bAETNA\b/i.test(s)) return 'Aetna';
  if (/\bCIGNA\b/i.test(s)) return 'Cigna';
  if (/\bHUMANA\b/i.test(s)) return 'Humana';
  if (/\b(UHC|UNITED\s*HEALTH|UNITEDHEALTHCARE)\b/i.test(s)) return 'UnitedHealthcare';
  if (/\b(BCBS|BLUE\s*CROSS|ANTHEM)\b/i.test(s)) return 'Blue Cross Blue Shield';
  if (/\bMULTIPLAN\b/i.test(s)) return 'MultiPlan';
  if (/\bFIRST\s*HEALTH\b/i.test(s)) return 'First Health';
  if (/\bMOLINA\b/i.test(s)) return 'Molina Healthcare';
  if (/\bCENTENE|AMBETTER\b/i.test(s)) return 'Ambetter';
  if (/\bTRICARE\b/i.test(s)) return 'TRICARE';
  return null; // Only keep widely recognizable payers!
}

/**
 * Computes non-spoiling slider range so that:
 *   sliderMin <= anchorPrice <= sliderMax
 *   sliderMin < targetPrice < sliderMax
 *   sliderInitial is realistic and doesn't leak targetPrice
 *   headroom above max varies deterministically by id so players can't guess by bar position!
 */
function computeSlider(anchorPrice, targetPrice, seedStr) {
  const minVal = Math.min(anchorPrice, targetPrice);
  const maxVal = Math.max(anchorPrice, targetPrice);

  let step = 50;
  if (maxVal >= 250000) step = 2500;
  else if (maxVal >= 120000) step = 1000;
  else if (maxVal >= 50000) step = 500;
  else if (maxVal >= 20000) step = 250;
  else if (maxVal >= 8000) step = 100;
  else if (maxVal >= 2000) step = 50;
  else if (maxVal >= 500) step = 25;
  else step = 10;

  const h = hashStr(seedStr);
  // Vary headroom between 1.28x and 1.78x so target isn't at a predictable position
  const headroomFactor = 1.28 + ((h % 51) / 100);
  const floorFactor = 0.35 + (((h >> 4) % 25) / 100);

  let sliderMin = Math.floor((minVal * floorFactor) / step) * step;
  if (sliderMin < step) sliderMin = Math.max(10, Math.floor(minVal * 0.5 / step) * step);
  if (sliderMin >= minVal) sliderMin = Math.max(0, Math.floor((minVal - step) / step) * step);

  let sliderMax = Math.ceil((maxVal * headroomFactor) / step) * step;
  if (sliderMax <= maxVal + step) sliderMax = Math.ceil((maxVal + step * 3) / step) * step;

  // Pick a calm, plausible initial value biased gently away from targetPrice
  const initMult = targetPrice > anchorPrice ? 1.35 + ((h % 30) / 100) : 0.75;
  let sliderInitial = Math.round((anchorPrice * initMult) / step) * step;
  if (sliderInitial <= sliderMin) sliderInitial = sliderMin + step;
  if (sliderInitial >= sliderMax) sliderInitial = sliderMax - step;
  // Never start directly on targetPrice
  if (Math.abs(sliderInitial - targetPrice) < step) {
    sliderInitial = Math.max(sliderMin + step, Math.min(sliderMax - step, sliderInitial - step * 2));
  }

  return { sliderMin, sliderMax, sliderStep: step, sliderInitial };
}

async function fetchJSON(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
}

async function fetchCmsByCode(apiUrl, codeField, code, maxRows = 3000) {
  const url = `${apiUrl}?filter[${codeField}]=${encodeURIComponent(code)}&size=${maxRows}`;
  const rows = await fetchJSON(url);
  return Array.isArray(rows) ? rows : [];
}

async function queryDoltHub(sql) {
  const url = `${DOLTHUB_API}?q=${encodeURIComponent(sql)}`;
  const data = await fetchJSON(url);
  if (data.query_execution_status !== 'Success') {
    throw new Error(`DoltHub SQL error: ${data.query_execution_message}`);
  }
  return data.rows || [];
}

// Strict anti-spoiler checker run before saving
const FORBIDDEN_PROMPT_PATTERNS = [
  /×/i,
  /\b\d+(\.\d+)?x\b/i,
  /\bmarkup\b/i,
  /\bbeats insurance\b/i,
  /\bshock(ing)?\b/i,
  /\bparadox\b/i,
  /\barbitrage\b/i,
  /\bovercharg/i,
  /\binflat/i,
];

const BANNED_INSTITUTION_PATTERNS = [
  /\b(Aurora St|Aurora Health|Mass General|Massachusetts General|Sutter|California Pacific|CPMC|University of |Univ\.? of |Memorial Regional|HCA\b|Moffitt|Cedars-?Sinai|Mayo\b|Cleveland Clinic|Mount Sinai|NYU|Langone|Kaiser|Stanford Health|Johns Hopkins|Baptist Health|Baptist Medical|AdventHealth|Providence Health|Providence Hospital|Ascension|Baylor|Methodist Hospital|Mercy Hospital|Mercy Medical|Banner Health|Banner Medical|Atrium Health|Intermountain|Northwell|Ochsner|Presbyterian|Montefiore|UCSF|UCLA|UPMC|St\.?\s+(Luke|Jude|Francis|Joseph'?s|Mary|Vincent|Mark|Clair|Dominic)|Saint\s+(Luke|Jude|Francis|Joseph|Mary|Vincent)|Sacred Heart|Samaritan|Grady Memorial|Parkland Health|Parkland Medical|Temple University|Brigham|Christus|TriStar|Bon Secours|Abbott Northwestern|Froedtert|Geisinger|Kettering Health|Asante|Wellstar|Hillcrest Medical|Henrico Doctors|LewisGale|Lovelace Medical|Menorah Medical|Merit Health|Roper Hospital|Stamford Hospital|Waterbury Hospital|West Jersey Hospital|Wetzel County Hospital|Ottumwa Regional|Rutherford Regional|Timpanogos Regional|Trident Medical|Mat-Su Regional|Harlem Hospital|BronxCare|MetroHealth|Denver Health|OrthoIndy|McBride Orthopedic|Keralty Hospital|District One Hospital|River Falls Area Hospital|Martha'?s Vineyard Hospital|Swedish Medical|Mills-Peninsula|Queen'?s Medical|Northern Light|CAMC|UMMC|CCN\s+\d|NPI\s+\d)/i,
];

function assertAnonymized(round) {
  const fieldsToInspect = [
    ['id', round.id],
    ['slug', round.slug],
    ['hospital', round.hospital],
    ['promptTitle', round.promptTitle],
    ['promptQuestion', round.promptQuestion],
    ['revealTitle', round.revealTitle],
    ['anchorLabel', round.anchorLabel],
    ['targetLabel', round.targetLabel],
    ['summary', round.summary],
    ['punchline', round.punchline],
    ['source.title', round.source.title],
    ['source.note', round.source.note],
    ...round.prices.flatMap((p, idx) => [
      [`prices[${idx}].label`, p.label],
      [`prices[${idx}].sublabel`, p.sublabel || ''],
    ]),
  ];
  for (const [field, value] of fieldsToInspect) {
    for (const pat of BANNED_INSTITUTION_PATTERNS) {
      if (pat.test(value)) {
        throw new Error(`INSTITUTION NAME LEAK in ${round.id}.${field}: matched ${pat} in "${value}"`);
      }
    }
  }
}

function assertSpoilerFree(round) {
  assertAnonymized(round);
  const targetStr = String(round.targetPrice);
  const targetFmt = fmtUSD(round.targetPrice);
  const checks = [
    ['promptTitle', round.promptTitle],
    ['promptQuestion', round.promptQuestion],
  ];
  if (round.binaryTrap) {
    checks.push(['binaryTrap.question', round.binaryTrap.question]);
    checks.push(['binaryTrap.revealNote', round.binaryTrap.revealNote]);
  }
  for (const [field, text] of checks) {
    if (text.includes(targetFmt) || (round.targetPrice >= 100 && text.includes(targetStr))) {
      throw new Error(`SPOILER in ${round.id}.${field}: contains target price (${targetFmt}): "${text}"`);
    }
    if (field === 'promptTitle' && text.includes('$')) {
      throw new Error(`SPOILER in ${round.id}.promptTitle: contains dollar sign: "${text}"`);
    }
    for (const pat of FORBIDDEN_PROMPT_PATTERNS) {
      if (pat.test(text)) {
        throw new Error(`SPOILER in ${round.id}.${field}: matched ${pat}: "${text}"`);
      }
    }
  }
  if (!(round.sliderMin < round.targetPrice && round.targetPrice < round.sliderMax)) {
    throw new Error(
      `SLIDER RANGE invalid in ${round.id}: min=${round.sliderMin} target=${round.targetPrice} max=${round.sliderMax}`
    );
  }
  if (!(round.sliderMin <= round.anchorPrice && round.anchorPrice <= round.sliderMax)) {
    throw new Error(
      `ANCHOR outside slider in ${round.id}: min=${round.sliderMin} anchor=${round.anchorPrice} max=${round.sliderMax}`
    );
  }
  const amounts = round.prices.map((p) => p.amount);
  if (!amounts.includes(round.anchorPrice) || !amounts.includes(round.targetPrice)) {
    throw new Error(`PRICES missing anchor or target in ${round.id}`);
  }
  for (let i = 1; i < amounts.length; i++) {
    if (amounts[i] < amounts[i - 1]) {
      throw new Error(`PRICES not sorted ascending in ${round.id}`);
    }
  }
}

async function main() {
  console.log('1/4 Fetching CY 2024 CMS Medicare Inpatient Hospitals data...');
  const inpatientByDrg = new Map();
  for (const drg of INPATIENT_DRGS) {
    const rawRows = await fetchCmsByCode(CMS_INPATIENT_API, 'DRG_Cd', drg.code, 3500);
    const cleaned = rawRows
      .map((r) => {
        const hospital = cleanName(r.Rndrng_Prvdr_Org_Name);
        const city = cleanCity(r.Rndrng_Prvdr_City);
        const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
        const discharges = Number(r.Tot_Dschrgs);
        const charge = Math.round(Number(r.Avg_Submtd_Cvrd_Chrg));
        const totalPay = Math.round(Number(r.Avg_Tot_Pymt_Amt));
        const mdcrPay = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
        return {
          ccn: String(r.Rndrng_Prvdr_CCN || '').trim(),
          hospital,
          city,
          state,
          cityState: `${city}, ${state}`,
          drgCode: drg.code,
          drgDesc: String(r.DRG_Desc || '').trim(),
          discharges,
          charge,
          totalPay,
          mdcrPay,
          ratio: mdcrPay > 0 ? charge / mdcrPay : 0,
          meta: drg,
        };
      })
      .filter(
        (r) =>
          r.hospital.length >= 6 &&
          r.hospital.length <= 60 &&
          r.city.length >= 2 &&
          /^[A-Z]{2}$/.test(r.state) &&
          r.discharges >= 15 &&
          r.mdcrPay >= 2500 &&
          r.charge > r.mdcrPay * 1.5 &&
          r.charge < 850000
      );
    inpatientByDrg.set(drg.code, cleaned);
    console.log(`  DRG ${drg.code} (${drg.shortName}): ${cleaned.length} valid hospitals`);
  }

  console.log('2/4 Fetching CY 2024 CMS Medicare Outpatient Hospitals data...');
  const outpatientByApc = new Map();
  for (const apc of OUTPATIENT_APCS) {
    const rawRows = await fetchCmsByCode(CMS_OUTPATIENT_API, 'APC_Cd', apc.code, 3000);
    const cleaned = rawRows
      .map((r) => {
        const hospital = cleanName(r.Rndrng_Prvdr_Org_Name);
        const city = cleanCity(r.Rndrng_Prvdr_City);
        const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
        const services = Number(r.CAPC_Srvcs);
        const charge = Math.round(Number(r.Avg_Tot_Sbmtd_Chrgs));
        const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
        const mdcrPay = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
        return {
          ccn: String(r.Rndrng_Prvdr_CCN || '').trim(),
          hospital,
          city,
          state,
          cityState: `${city}, ${state}`,
          apcCode: apc.code,
          apcDesc: String(r.APC_Desc || '').trim(),
          services,
          charge,
          allowed,
          mdcrPay,
          ratio: mdcrPay > 0 ? charge / mdcrPay : 0,
          meta: apc,
        };
      })
      .filter(
        (r) =>
          r.hospital.length >= 6 &&
          r.hospital.length <= 60 &&
          r.city.length >= 2 &&
          /^[A-Z]{2}$/.test(r.state) &&
          r.services >= 20 &&
          r.mdcrPay >= 600 &&
          r.charge > r.mdcrPay * 1.5 &&
          r.charge < 250000
      );
    outpatientByApc.set(apc.code, cleaned);
    console.log(`  APC ${apc.code} (${apc.shortName}): ${cleaned.length} valid hospitals`);
  }

  console.log('3/4 Fetching DoltHub Hospital Price Transparency MRF filings...');
  const doltCashCandidates = [];
  const doltSameBuildingCandidates = [];

  for (const cpt of DOLTHUB_CPTS) {
    try {
      // Two-step primary-key lookup avoids DoltHub JOIN timeouts on high-volume CPTs
      const priceRows = await queryDoltHub(`
        SELECT code, npi_number, payer, price
        FROM prices
        WHERE code = '${cpt.code}'
          AND price >= ${cpt.minReasonable}
          AND price <= ${cpt.maxReasonable}
        LIMIT 500
      `);

      const npis = [...new Set(priceRows.map((r) => String(r.npi_number || '').trim()).filter(Boolean))];
      if (npis.length === 0) {
        console.log(`  CPT ${cpt.code} (${cpt.shortName}): 0 MRF rows`);
        continue;
      }

      const hospMap = new Map();
      const inList = npis.map((n) => `'${n.replace(/'/g, '')}'`).join(',');
      const hospRows = await queryDoltHub(`
        SELECT npi_number, name, city, state, publish_date
        FROM hospitals
        WHERE npi_number IN (${inList})
      `);
      for (const h of hospRows) {
        hospMap.set(String(h.npi_number).trim(), h);
      }

      const rows = priceRows
        .map((p) => {
          const h = hospMap.get(String(p.npi_number).trim());
          if (!h || !h.name || !h.city || !h.state) return null;
          return { ...p, name: h.name, city: h.city, state: h.state, publish_date: h.publish_date };
        })
        .filter(Boolean);

      // Group by hospital NPI
      const byHosp = new Map();
      for (const row of rows) {
        const payer = cleanPayerName(row.payer);
        if (!payer) continue;
        const price = Math.round(Number(row.price));
        if (!Number.isFinite(price) || price < cpt.minReasonable || price > cpt.maxReasonable) continue;
        const state = String(row.state || '').trim().toUpperCase();
        if (!/^[A-Z]{2}$/.test(state)) continue;
        const hospital = cleanName(row.name);
        const city = cleanCity(row.city);
        if (hospital.length < 5 || hospital.length > 58 || city.length < 2) continue;
        // Skip urgent care clinics for hospital surgical/maternity procedures
        if (
          (cpt.category === 'surgery' || cpt.neutralCategory === 'Maternity & Delivery') &&
          /\burgent\s*care\b/i.test(hospital)
        ) {
          continue;
        }

        const key = row.npi_number;
        if (!byHosp.has(key)) {
          byHosp.set(key, {
            npi: String(row.npi_number).trim(),
            hospital,
            city,
            state,
            cityState: `${city}, ${state}`,
            publishYear: String(row.publish_date || '2021').slice(0, 4) || '2021',
            payers: new Map(),
            meta: cpt,
          });
        }
        const entry = byHosp.get(key);
        // Keep one clean price per canonical payer (if multiple plans under same payer, keep highest or distinct)
        if (!entry.payers.has(payer)) {
          entry.payers.set(payer, price);
        } else {
          // Keep median/higher for commercial, lowest for cash
          if (payer === 'Uninsured Cash Price') {
            entry.payers.set(payer, Math.min(entry.payers.get(payer), price));
          } else {
            entry.payers.set(payer, Math.max(entry.payers.get(payer), price));
          }
        }
      }

      for (const entry of byHosp.values()) {
        const cashPrice = entry.payers.get('Uninsured Cash Price');
        const commercial = [...entry.payers.entries()]
          .filter(([p]) => p !== 'Uninsured Cash Price')
          .sort((a, b) => a[1] - b[1]);

        // Cash Beats Insurance candidate
        if (cashPrice && commercial.length >= 2) {
          const topComm = commercial[commercial.length - 1];
          const midComm = commercial.find(([, amt]) => amt > cashPrice * 1.2 && amt < topComm[1] * 0.92);
          const ratio = topComm[1] / cashPrice;
          const gap = topComm[1] - cashPrice;
          if (ratio >= 1.85 && ratio <= 9.5 && gap >= (cpt.code === '80053' ? 80 : 350)) {
            doltCashCandidates.push({
              ...entry,
              cashPrice,
              topPayer: topComm[0],
              topPrice: topComm[1],
              midPayer: midComm ? midComm[0] : null,
              midPrice: midComm ? midComm[1] : null,
              ratio,
              gap,
            });
          }
        }

        // Same Building (Commercial Insurer vs Commercial Insurer) candidate
        if (commercial.length >= 3) {
          const lowComm = commercial[0];
          const highComm = commercial[commercial.length - 1];
          const midComm = commercial[Math.floor(commercial.length / 2)];
          const ratio = highComm[1] / lowComm[1];
          const gap = highComm[1] - lowComm[1];
          if (ratio >= 2.2 && ratio <= 9.5 && gap >= (cpt.code === '80053' ? 80 : 450)) {
            doltSameBuildingCandidates.push({
              ...entry,
              lowPayer: lowComm[0],
              lowPrice: lowComm[1],
              midPayer: midComm[0] !== lowComm[0] && midComm[0] !== highComm[0] ? midComm[0] : null,
              midPrice: midComm[1],
              highPayer: highComm[0],
              highPrice: highComm[1],
              ratio,
              gap,
            });
          }
        }
      }
      console.log(
        `  CPT ${cpt.code} (${cpt.shortName}): ${rows.length} MRF rows -> ${doltCashCandidates.length} cash / ${doltSameBuildingCandidates.length} building cumulative`
      );
    } catch (err) {
      console.warn(`  CPT ${cpt.code} skipped: ${err.message}`);
    }
  }

  console.log('4/4 Curating 95 diverse, high-disparity, spoiler-free scenarios...');

  const selectedRounds = [];
  const usedIds = new Set(RESERVED_IDS);
  const hospitalCount = new Map();
  const cityCount = new Map();
  const stateCount = new Map();
  const procCount = new Map();

  function addCount(map, key) {
    map.set(key, (map.get(key) || 0) + 1);
  }
  function getCount(map, key) {
    return map.get(key) || 0;
  }

  // Track uniqueness for pairs
  const usedPairKeys = new Set();

  // =========================================================================
  // ARCHETYPE A: 35 SAME-CITY HOSPITAL-VS-HOSPITAL SPREADS (CMS Inpatient + Outpatient)
  // =========================================================================
  const sameCityCandidates = [];

  // Gather Inpatient Same-City pairs
  for (const [drgCode, rows] of inpatientByDrg.entries()) {
    const byCity = new Map();
    for (const r of rows) {
      if (!byCity.has(r.cityState)) byCity.set(r.cityState, []);
      byCity.get(r.cityState).push(r);
    }
    for (const [cityState, list] of byCity.entries()) {
      if (list.length < 2) continue;
      const sorted = [...list].sort((a, b) => a.charge - b.charge);
      const low = sorted[0];
      const high = sorted[sorted.length - 1];
      if (low.ccn === high.ccn || low.hospital === high.hospital) continue;
      const ratio = high.charge / low.charge;
      const gap = high.charge - low.charge;
      if (ratio >= 2.15 && ratio <= 7.5 && gap >= 18000 && low.mdcrPay < low.charge * 0.85) {
        sameCityCandidates.push({
          kind: 'inpatient',
          cityState,
          city: low.city,
          state: low.state,
          low,
          high,
          ratio,
          gap,
          meta: low.meta,
          billingCode: `DRG ${drgCode}`,
          score: ratio * 15 + Math.log10(gap) * 8 + (low.discharges + high.discharges > 100 ? 6 : 0),
        });
      }
    }
  }

  // Gather Outpatient Same-City pairs
  for (const [apcCode, rows] of outpatientByApc.entries()) {
    const byCity = new Map();
    for (const r of rows) {
      if (!byCity.has(r.cityState)) byCity.set(r.cityState, []);
      byCity.get(r.cityState).push(r);
    }
    for (const [cityState, list] of byCity.entries()) {
      if (list.length < 2) continue;
      const sorted = [...list].sort((a, b) => a.charge - b.charge);
      const low = sorted[0];
      const high = sorted[sorted.length - 1];
      if (low.ccn === high.ccn || low.hospital === high.hospital) continue;
      const ratio = high.charge / low.charge;
      const gap = high.charge - low.charge;
      if (ratio >= 2.2 && ratio <= 8.0 && gap >= 6000 && low.mdcrPay < low.charge * 0.85) {
        sameCityCandidates.push({
          kind: 'outpatient',
          cityState,
          city: low.city,
          state: low.state,
          low,
          high,
          ratio,
          gap,
          meta: low.meta,
          billingCode: `APC ${apcCode}`,
          score: ratio * 15 + Math.log10(gap) * 7 + (low.services + high.services > 120 ? 6 : 0),
        });
      }
    }
  }

  sameCityCandidates.sort((a, b) => b.score - a.score);

  const TARGET_SAME_CITY = 35;
  let sameCityPicked = 0;

  // Multi-pass greedy diversity picker (tight caps first, gently relaxing)
  for (const pass of [
    { maxCity: 1, maxState: 2, maxProc: 3, maxHosp: 1 },
    { maxCity: 2, maxState: 3, maxProc: 4, maxHosp: 1 },
    { maxCity: 2, maxState: 5, maxProc: 6, maxHosp: 2 },
  ]) {
    if (sameCityPicked >= TARGET_SAME_CITY) break;
    for (const c of sameCityCandidates) {
      if (sameCityPicked >= TARGET_SAME_CITY) break;
      const pairKey = `${c.billingCode}|${c.low.ccn}|${c.high.ccn}`;
      if (usedPairKeys.has(pairKey)) continue;
      if (getCount(cityCount, c.cityState) >= pass.maxCity) continue;
      if (getCount(stateCount, c.state) >= pass.maxState) continue;
      if (getCount(procCount, c.meta.procedure) >= pass.maxProc) continue;
      if (getCount(hospitalCount, c.low.hospital) >= pass.maxHosp) continue;
      if (getCount(hospitalCount, c.high.hospital) >= pass.maxHosp) continue;

      // Also reserve ~10 outpatient same-city slots so inpatient doesn't crowd out outpatient
      const outCountSoFar = selectedRounds.filter(
        (r) => r.anomalyTag === 'Same City' && r.billingCode.startsWith('APC')
      ).length;
      const inCountSoFar = sameCityPicked - outCountSoFar;
      if (c.kind === 'inpatient' && inCountSoFar >= 24 && pass.maxCity === 1) continue;

      const idBase = slugify(`cms-city-${c.city}-${c.state}-${c.meta.shortName}`);
      let id = idBase;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${idBase}-${suffix++}`;
      }

      const lowCat = classifyFacility(c.low.hospital);
      const highCat = classifyFacility(c.high.hospital);
      const { lowLabel, highLabel, sameCategory, lowPromptRef, highPromptRef } = pairFacilityLabels(lowCat, highCat);
      const anchorPrice = c.low.charge;
      const targetPrice = c.high.charge;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [];
      if (c.low.mdcrPay > 0 && c.low.mdcrPay < anchorPrice - 300) {
        prices.push({
          label: 'Medicare Payment',
          sublabel: `CMS avg paid in ${c.city}`,
          amount: c.low.mdcrPay,
          role: 'benchmark',
        });
      }
      prices.push({
        label: lowLabel,
        sublabel: `Avg billed charge in ${c.city}`,
        amount: anchorPrice,
        role: 'insurer',
      });
      prices.push({
        label: highLabel,
        sublabel: `Avg billed charge in ${c.city}`,
        amount: targetPrice,
        role: 'sticker',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const slider = computeSlider(anchorPrice, targetPrice, id);
      const isOutpatient = c.kind === 'outpatient';

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: sameCategory ? `${lowLabel} vs. ${highLabel}` : `${highLabel} vs. ${lowLabel}`,
        city: c.cityState,
        procedure: c.meta.procedure,
        billingCode: c.billingCode,
        category: c.meta.category,
        neutralCategory: c.meta.neutralCategory,
        anomalyTag: 'Same City',
        headlineStat: `${ratioStr}× price gap across ${c.city}`,
        summary: `For the exact same ${formatProcInline(c.meta.procedure)} (${c.billingCode}) in ${c.cityState}, ${lowPromptRef} bills an average of ${fmtUSD(anchorPrice)} while ${highPromptRef} bills ${fmtUSD(targetPrice)}.`,
        promptTitle: `Two ${c.city} Hospitals, One ${c.meta.shortName}`,
        promptQuestion: `In ${c.cityState}, ${lowPromptRef} bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.meta.procedure))} (${c.billingCode}). What is the average billed charge for the same procedure across town at ${highPromptRef}?`,
        revealTitle: `${ratioStr}× Across ${c.city} (${gapStr} Gap)`,
        anchorLabel: lowLabel,
        anchorPrice,
        targetLabel: highLabel,
        targetPrice,
        ...slider,
        prices,
        punchline: `In the same city (${c.cityState}), ${highPromptRef} bills ${fmtUSD(targetPrice)} versus ${fmtUSD(anchorPrice)} at ${lowPromptRef} — a ${gapStr} (${ratioStr}×) difference for ${c.billingCode}.`,
        source: {
          publication: 'CMS — Centers for Medicare & Medicaid Services',
          title: isOutpatient
            ? 'Medicare Outpatient Hospitals — by Provider and Service (CY 2024)'
            : 'Medicare Inpatient Hospitals — by Provider and Service (CY 2024)',
          year: '2024',
          note: `Official CY 2024 CMS ${isOutpatient ? 'OPPS' : 'IPPS'} public data comparing two facilities in ${c.cityState} for ${c.billingCode}; facilities anonymized by type.`,
          url: isOutpatient ? CMS_OUTPATIENT_URL : CMS_INPATIENT_URL,
        },
      };

      assertSpoilerFree(round);
      selectedRounds.push(round);
      usedIds.add(id);
      usedPairKeys.add(pairKey);
      addCount(cityCount, c.cityState);
      addCount(stateCount, c.state);
      addCount(procCount, c.meta.procedure);
      addCount(hospitalCount, c.low.hospital);
      addCount(hospitalCount, c.high.hospital);
      sameCityPicked++;
    }
  }
  console.log(`  Picked ${sameCityPicked} Same-City Hospital-vs-Hospital scenarios.`);

  // =========================================================================
  // ARCHETYPE B: 20 DOLTHUB REAL MRF SCENARIOS (Cash Beats Insurance + Same Building)
  // =========================================================================
  const TARGET_CASH = 9;
  const TARGET_BUILDING = 11;
  let cashPicked = 0;
  let buildingPicked = 0;

  // Score DoltHub Cash Beats Insurance candidates
  doltCashCandidates.sort((a, b) => {
    const aMat = a.meta.neutralCategory === 'Maternity & Delivery' || a.meta.neutralCategory === 'Outpatient Imaging' ? 20 : 0;
    const bMat = b.meta.neutralCategory === 'Maternity & Delivery' || b.meta.neutralCategory === 'Outpatient Imaging' ? 20 : 0;
    return bMat + b.ratio * 10 - (aMat + a.ratio * 10);
  });

  // Deduplicate identical-system DoltHub MRF fee schedules (same CPT + identical anchor & target)
  const usedMrfFeeKeys = new Set();

  for (const pass of [
    { maxHosp: 1, maxState: 2, maxProc: 2 },
    { maxHosp: 1, maxState: 3, maxProc: 3 },
    { maxHosp: 2, maxState: 4, maxProc: 4 },
  ]) {
    if (cashPicked >= TARGET_CASH) break;
    for (const c of doltCashCandidates) {
      if (cashPicked >= TARGET_CASH) break;
      const feeKey = `${c.meta.code}|${c.cashPrice}|${c.topPrice}`;
      if (usedMrfFeeKeys.has(feeKey)) continue;
      if (getCount(hospitalCount, c.hospital) >= pass.maxHosp) continue;
      if (getCount(stateCount, c.state) >= pass.maxState + 2) continue;
      if (getCount(procCount, c.meta.procedure) >= pass.maxProc + 1) continue;

      const idBase = slugify(`mrf-cash-${c.city}-${c.state}-${c.meta.shortName}`);
      let id = idBase;
      let suffix = 2;
      while (usedIds.has(id)) id = `${idBase}-${suffix++}`;

      const facilityCat = classifyFacility(c.hospital);
      const facilityRef = withArticle(facilityCat.toLowerCase());
      const anchorPrice = c.cashPrice;
      const targetPrice = c.topPrice;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [
        {
          label: 'Uninsured Cash Price',
          sublabel: 'Facility disclosed self-pay rate',
          amount: anchorPrice,
          role: 'cash',
        },
      ];
      if (c.midPayer && c.midPrice && c.midPrice > anchorPrice + 40 && c.midPrice < targetPrice - 40) {
        prices.push({
          label: `${c.midPayer} Negotiated`,
          sublabel: 'Commercial in-network rate',
          amount: c.midPrice,
          role: 'insurer',
        });
      }
      prices.push({
        label: `${c.topPayer} Negotiated`,
        sublabel: 'Commercial in-network rate',
        amount: targetPrice,
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const slider = computeSlider(anchorPrice, targetPrice, id);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: facilityCat,
        city: c.cityState,
        procedure: c.meta.procedure,
        billingCode: c.meta.billingCode,
        category: c.meta.category,
        neutralCategory: c.meta.neutralCategory,
        anomalyTag: 'Cash Beats Insurance',
        headlineStat: `${ratioStr}× cash rate via ${c.topPayer}`,
        summary: `At ${facilityRef} in ${c.cityState}, paying cash for ${withArticle(formatProcInline(c.meta.procedure))} (${c.meta.billingCode}) costs ${fmtUSD(anchorPrice)} — while ${c.topPayer}'s negotiated rate is ${fmtUSD(targetPrice)}.`,
        promptTitle: `Cash vs. Insurance for ${withArticle(c.meta.shortName)} in ${c.city}`,
        promptQuestion: `At ${facilityRef} in ${c.cityState}, the self-pay cash price for ${withArticle(formatProcInline(c.meta.procedure))} (${c.meta.billingCode}) is ${fmtUSD(anchorPrice)}. What is ${c.topPayer}'s negotiated in-network rate at the same facility?`,
        revealTitle: `${c.topPayer} Pays ${ratioStr}× the Cash Price`,
        anchorLabel: 'Uninsured Cash Price',
        anchorPrice,
        targetLabel: `${c.topPayer} In-Network`,
        targetPrice,
        ...slider,
        prices,
        punchline: `Paying cash (${fmtUSD(anchorPrice)}) at ${facilityRef} in ${c.cityState} saves ${gapStr} compared to ${c.topPayer}'s negotiated rate (${fmtUSD(targetPrice)} — ${ratioStr}× higher) for ${c.meta.billingCode}.`,
        source: {
          publication: 'CMS Hospital Price Transparency (via DoltHub MRF)',
          title: `${facilityCat} — CMS Hospital Price Transparency MRF Filing`,
          year: c.publishYear,
          note: `Hospital MRF disclosure for ${c.meta.billingCode} in ${c.cityState}, archived in DoltHub's public Hospital Price Transparency database; facility anonymized by type.`,
          url: DOLTHUB_URL,
        },
      };

      assertSpoilerFree(round);
      selectedRounds.push(round);
      usedIds.add(id);
      usedMrfFeeKeys.add(feeKey);
      addCount(cityCount, c.cityState);
      addCount(stateCount, c.state);
      addCount(procCount, c.meta.procedure);
      addCount(hospitalCount, c.hospital);
      cashPicked++;
    }
  }
  console.log(`  Picked ${cashPicked} DoltHub Cash-Beats-Insurance scenarios.`);

  // Score DoltHub Same-Building (Commercial vs Commercial) candidates
  doltSameBuildingCandidates.sort((a, b) => {
    const aBoost =
      a.meta.neutralCategory === 'Maternity & Delivery'
        ? 35
        : a.meta.neutralCategory === 'Outpatient Imaging'
          ? 20
          : 0;
    const bBoost =
      b.meta.neutralCategory === 'Maternity & Delivery'
        ? 35
        : b.meta.neutralCategory === 'Outpatient Imaging'
          ? 20
          : 0;
    return bBoost + b.ratio * 10 - (aBoost + a.ratio * 10);
  });

  for (const pass of [
    { maxHosp: 1, maxProc: 2 },
    { maxHosp: 1, maxProc: 3 },
    { maxHosp: 2, maxProc: 5 },
  ]) {
    if (buildingPicked >= TARGET_BUILDING) break;
    for (const c of doltSameBuildingCandidates) {
      if (buildingPicked >= TARGET_BUILDING) break;
      const feeKey = `${c.meta.code}|${c.lowPrice}|${c.highPrice}`;
      if (usedMrfFeeKeys.has(feeKey)) continue;
      if (getCount(hospitalCount, c.hospital) >= pass.maxHosp) continue;
      if (getCount(procCount, c.meta.procedure) >= pass.maxProc + 2) continue;

      const idBase = slugify(`mrf-bldg-${c.city}-${c.state}-${c.meta.shortName}`);
      let id = idBase;
      let suffix = 2;
      while (usedIds.has(id)) id = `${idBase}-${suffix++}`;

      const facilityCat = classifyFacility(c.hospital);
      const facilityRef = withArticle(facilityCat.toLowerCase());
      const anchorPrice = c.lowPrice;
      const targetPrice = c.highPrice;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [
        {
          label: `${c.lowPayer} Negotiated`,
          sublabel: 'Commercial in-network rate',
          amount: anchorPrice,
          role: 'benchmark',
        },
      ];
      if (c.midPayer && c.midPrice > anchorPrice + 40 && c.midPrice < targetPrice - 40) {
        prices.push({
          label: `${c.midPayer} Negotiated`,
          sublabel: 'Commercial in-network rate',
          amount: c.midPrice,
          role: 'insurer',
        });
      }
      prices.push({
        label: `${c.highPayer} Negotiated`,
        sublabel: 'Commercial in-network rate',
        amount: targetPrice,
        role: 'sticker',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const slider = computeSlider(anchorPrice, targetPrice, id);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: facilityCat,
        city: c.cityState,
        procedure: c.meta.procedure,
        billingCode: c.meta.billingCode,
        category: c.meta.category,
        neutralCategory: c.meta.neutralCategory,
        anomalyTag: 'Same Building',
        headlineStat: `${ratioStr}× spread between insurers`,
        summary: `Inside ${facilityRef} in ${c.cityState}, ${c.lowPayer} pays ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.meta.procedure))} (${c.meta.billingCode}) while ${c.highPayer} pays ${fmtUSD(targetPrice)}.`,
        promptTitle: `${facilityCat} in ${c.city}: ${c.meta.shortName}`,
        promptQuestion: `At ${facilityRef} in ${c.cityState}, ${c.lowPayer}'s negotiated rate for ${withArticle(formatProcInline(c.meta.procedure))} (${c.meta.billingCode}) is ${fmtUSD(anchorPrice)}. What is ${c.highPayer}'s negotiated rate for the same procedure in the same building?`,
        revealTitle: `${c.highPayer} Pays ${ratioStr}× ${c.lowPayer} Inside One Facility`,
        anchorLabel: `${c.lowPayer} In-Network`,
        anchorPrice,
        targetLabel: `${c.highPayer} In-Network`,
        targetPrice,
        ...slider,
        prices,
        punchline: `Inside ${facilityRef} in ${c.cityState}, ${c.highPayer} pays ${fmtUSD(targetPrice)} versus ${fmtUSD(anchorPrice)} for ${c.lowPayer} — a ${gapStr} (${ratioStr}×) gap for the exact same ${c.meta.billingCode}.`,
        source: {
          publication: 'CMS Hospital Price Transparency (via DoltHub MRF)',
          title: `${facilityCat} — CMS Hospital Price Transparency MRF Filing`,
          year: c.publishYear,
          note: `Hospital MRF disclosure for ${c.meta.billingCode} in ${c.cityState}, archived in DoltHub's public Hospital Price Transparency database; facility anonymized by type.`,
          url: DOLTHUB_URL,
        },
      };

      assertSpoilerFree(round);
      selectedRounds.push(round);
      usedIds.add(id);
      usedMrfFeeKeys.add(feeKey);
      addCount(cityCount, c.cityState);
      addCount(stateCount, c.state);
      addCount(procCount, c.meta.procedure);
      addCount(hospitalCount, c.hospital);
      buildingPicked++;
    }
  }
  console.log(`  Picked ${buildingPicked} DoltHub Same-Building commercial scenarios.`);

  // =========================================================================
  // ARCHETYPE C: FILL TO EXACTLY 95 WITH HOSPITAL STICKER VS. MEDICARE REIMBURSEMENT (~40+)
  // =========================================================================
  const TARGET_TOTAL = 95;
  const remainingNeeded = TARGET_TOTAL - selectedRounds.length;

  const markupCandidates = [];
  for (const [drgCode, rows] of inpatientByDrg.entries()) {
    for (const r of rows) {
      if (r.ratio >= 6.0 && r.ratio <= 17.5 && r.charge - r.mdcrPay >= 25000 && r.discharges >= 20) {
        markupCandidates.push({
          kind: 'inpatient',
          row: r,
          billingCode: `DRG ${drgCode}`,
          score: r.ratio * 10 + Math.log10(r.discharges) * 6,
        });
      }
    }
  }
  for (const [apcCode, rows] of outpatientByApc.entries()) {
    for (const r of rows) {
      if (r.ratio >= 6.0 && r.ratio <= 18.0 && r.charge - r.mdcrPay >= 8000 && r.services >= 25) {
        markupCandidates.push({
          kind: 'outpatient',
          row: r,
          billingCode: `APC ${apcCode}`,
          score: r.ratio * 10 + Math.log10(r.services) * 5,
        });
      }
    }
  }

  markupCandidates.sort((a, b) => b.score - a.score);

  let markupPicked = 0;
  for (const pass of [
    { maxHosp: 1, maxCity: 1, maxState: 2, maxProc: 3 },
    { maxHosp: 1, maxCity: 2, maxState: 3, maxProc: 5 },
    { maxHosp: 1, maxCity: 3, maxState: 5, maxProc: 7 },
    { maxHosp: 2, maxCity: 4, maxState: 8, maxProc: 10 },
  ]) {
    if (markupPicked >= remainingNeeded) break;
    for (const c of markupCandidates) {
      if (markupPicked >= remainingNeeded) break;
      const r = c.row;
      if (getCount(hospitalCount, r.hospital) >= pass.maxHosp) continue;
      if (getCount(cityCount, r.cityState) >= pass.maxCity) continue;
      if (getCount(stateCount, r.state) >= pass.maxState) continue;
      if (getCount(procCount, r.meta.procedure) >= pass.maxProc) continue;

      // Balance outpatient vs inpatient (~14 outpatient, ~26 inpatient)
      const outMarkupCount = selectedRounds.filter(
        (x) => x.anomalyTag === 'Medicare Markup' && x.billingCode.startsWith('APC')
      ).length;
      const inMarkupCount = markupPicked - outMarkupCount;
      if (c.kind === 'inpatient' && inMarkupCount >= 26 && pass.maxCity <= 2) continue;

      const idBase = slugify(`cms-mdcr-${r.city}-${r.state}-${r.meta.shortName}`);
      let id = idBase;
      let suffix = 2;
      while (usedIds.has(id)) id = `${idBase}-${suffix++}`;

      const facilityCat = classifyFacility(r.hospital);
      const facilityRef = withArticle(facilityCat.toLowerCase());
      const anchorPrice = r.mdcrPay;
      const targetPrice = r.charge;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [
        {
          label: 'Medicare Payment',
          sublabel:
            c.kind === 'outpatient'
              ? 'CMS Part B hospital reimbursement'
              : 'CMS Part A hospital reimbursement',
          amount: anchorPrice,
          role: 'benchmark',
        },
      ];

      if (c.kind === 'inpatient' && r.totalPay > anchorPrice + 250 && r.totalPay < targetPrice - 500) {
        prices.push({
          label: 'Total Paid (incl. Copay)',
          sublabel: 'Medicare + patient deductible/coins.',
          amount: r.totalPay,
          role: 'insurer',
        });
      } else if (c.kind === 'outpatient' && r.allowed > anchorPrice + 100 && r.allowed < targetPrice - 300) {
        prices.push({
          label: 'Medicare Allowed Total',
          sublabel: 'Medicare + patient copay total',
          amount: r.allowed,
          role: 'insurer',
        });
      }

      prices.push({
        label: 'Hospital Billed Charge',
        sublabel: 'Average chargemaster sticker bill',
        amount: targetPrice,
        role: 'sticker',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const slider = computeSlider(anchorPrice, targetPrice, id);
      const isOutpatient = c.kind === 'outpatient';

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: facilityCat,
        city: r.cityState,
        procedure: r.meta.procedure,
        billingCode: c.billingCode,
        category: r.meta.category,
        neutralCategory: r.meta.neutralCategory,
        anomalyTag: 'Medicare Markup',
        headlineStat: `${ratioStr}× Medicare reimbursement`,
        summary: `At ${facilityRef} in ${r.cityState}, Medicare pays an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(r.meta.procedure))} (${c.billingCode}) while the facility bills ${fmtUSD(targetPrice)}.`,
        promptTitle: `${facilityCat} in ${r.city}: ${r.meta.shortName}`,
        promptQuestion: `At ${facilityRef} in ${r.cityState}, Medicare reimburses an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(r.meta.procedure))} (${c.billingCode}). What is the facility's average billed charge for the same care?`,
        revealTitle: `${ratioStr}× Medicare at ${withArticle(facilityCat)}`,
        anchorLabel: 'Medicare Reimbursement',
        anchorPrice,
        targetLabel: 'Hospital Billed Charge',
        targetPrice,
        ...slider,
        prices,
        punchline: `This ${facilityCat.toLowerCase()} in ${r.cityState} bills ${fmtUSD(targetPrice)} for ${c.billingCode} — ${ratioStr}× (${gapStr} above) Medicare's ${fmtUSD(anchorPrice)} reimbursement.`,
        source: {
          publication: 'CMS — Centers for Medicare & Medicaid Services',
          title: isOutpatient
            ? 'Medicare Outpatient Hospitals — by Provider and Service (CY 2024)'
            : 'Medicare Inpatient Hospitals — by Provider and Service (CY 2024)',
          year: '2024',
          note: `Official CY 2024 CMS ${isOutpatient ? 'OPPS' : 'IPPS'} public data (${isOutpatient ? `${r.services} services` : `${r.discharges} discharges`} in ${r.cityState}) under ${c.billingCode}; facility anonymized by type.`,
          url: isOutpatient ? CMS_OUTPATIENT_URL : CMS_INPATIENT_URL,
        },
      };

      assertSpoilerFree(round);
      selectedRounds.push(round);
      usedIds.add(id);
      addCount(cityCount, r.cityState);
      addCount(stateCount, r.state);
      addCount(procCount, r.meta.procedure);
      addCount(hospitalCount, r.hospital);
      markupPicked++;
    }
  }
  console.log(`  Picked ${markupPicked} Hospital-Sticker-vs-Medicare scenarios.`);

  // Assign sequential roundNumbers starting at 9 (after the 8 flagship rounds)
  selectedRounds.forEach((r, idx) => {
    r.roundNumber = idx + 9;
  });

  // Final verification summary
  const uniqueCities = new Set(selectedRounds.map((r) => r.city));
  const uniqueStates = new Set(selectedRounds.map((r) => r.city.split(', ')[1]));
  const uniqueProcs = new Set(selectedRounds.map((r) => r.procedure));
  const tagCounts = {};
  const catCounts = {};
  const facilityCounts = {};
  for (const r of selectedRounds) {
    assertSpoilerFree(r);
    tagCounts[r.anomalyTag] = (tagCounts[r.anomalyTag] || 0) + 1;
    catCounts[r.neutralCategory] = (catCounts[r.neutralCategory] || 0) + 1;
    for (const part of r.hospital.split(' vs. ')) {
      const base = part.replace(/\s+[AB]$/, '');
      facilityCounts[base] = (facilityCounts[base] || 0) + 1;
    }
  }

  const tsContent = `// AUTO-GENERATED by scripts/fetch_cms_cases.mjs from live official public APIs:
//   - CMS Medicare Inpatient Hospitals - by Provider and Service (CY 2024)
//   - CMS Medicare Outpatient Hospitals - by Provider and Service (CY 2024)
//   - CMS Hospital Price Transparency MRF filings (via DoltHub public archive)
//   All facilities are anonymized by facility category (zero institution names).
//
// Generated: ${new Date().toISOString()}
// Total verified scenarios: ${selectedRounds.length}
// Cities: ${uniqueCities.size} | States: ${uniqueStates.size} | Procedures: ${uniqueProcs.size}

import type { GameRound } from './cases';

export const GENERATED_ROUNDS: GameRound[] = ${JSON.stringify(selectedRounds, null, 2)};
`;

  await fs.writeFile(OUTPUT_PATH, tsContent, 'utf8');
  console.log('\n=== GENERATION COMPLETE ===');
  console.log(`Written: ${OUTPUT_PATH}`);
  console.log(`Total scenarios: ${selectedRounds.length}`);
  console.log(`Unique cities: ${uniqueCities.size} | Unique states: ${uniqueStates.size} | Unique procedures: ${uniqueProcs.size}`);
  console.log('By anomalyTag:', tagCounts);
  console.log('By neutralCategory:', catCounts);
  console.log('By facilityCategory:', facilityCounts);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
