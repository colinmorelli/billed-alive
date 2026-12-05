#!/usr/bin/env node
/**
 * Fetches 100% REAL, publicly auditable U.S. hospital pricing data using ONLY
 * actual negotiated commercial insurer rates, real discounted self-pay cash prices,
 * and real CMS Medicare Allowed / Total Paid amounts — ZERO chargemaster / gross
 * / billed / sticker charges anywhere!
 *
 * Live Data Sources:
 *   1. CMS Hospital Price Transparency MRF filings (via DoltHub public archive)
 *   2. CMS Medicare Inpatient Hospitals — by Provider and Service (CY 2024, Avg_Tot_Pymt_Amt / Avg_Mdcr_Pymt_Amt ONLY)
 *   3. CMS Medicare Outpatient Hospitals — by Provider and Service (CY 2024, Avg_Mdcr_Alowd_Amt ONLY)
 *   4. CMS Medicare Physician & Other Practitioners — by Provider and Service (CY 2024, Avg_Mdcr_Alowd_Amt ONLY)
 *
 * Generates 95 verified, strictly anonymized, spoiler-free scenarios into
 * src/data/generatedCases.ts across 5 archetypes:
 *   - Same Building (~30): Insurer A vs. Insurer B negotiated rates inside one facility
 *   - Cash Beats Insurance (~20): Discounted self-pay cash vs. commercial insurer negotiated rate
 *   - Same Insurer (~10): Two plans from the same insurer inside one facility
 *   - Medicare Markup (~20): Real CMS Medicare Allowed/Paid vs. commercial insurer negotiated rate
 *   - Same City (~15): Two anonymized facilities in the exact same city (commercial rates or Medicare Total Paid)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'src', 'data', 'generatedCases.ts');

const CMS_INPATIENT_API =
  'https://data.cms.gov/data-api/v1/dataset/690ddc6c-2767-4618-b277-420ffb2bf27c/data';
const CMS_INPATIENT_URL =
  'https://data.cms.gov/provider-summary-by-type-of-service/medicare-inpatient-hospitals/medicare-inpatient-hospitals-by-provider-and-service';

const CMS_OUTPATIENT_API =
  'https://data.cms.gov/data-api/v1/dataset/ccbc9a44-40d4-46b4-a709-5caa59212e50/data';
const CMS_OUTPATIENT_URL =
  'https://data.cms.gov/provider-summary-by-type-of-service/medicare-outpatient-hospitals/medicare-outpatient-hospitals-by-provider-and-service';

const CMS_PHYS_API =
  'https://data.cms.gov/data-api/v1/dataset/92396110-2aed-4d63-a6a2-5d6207d46a29/data';

const DOLTHUB_API =
  'https://www.dolthub.com/api/v1alpha1/dolthub/hospital-price-transparency/master';
const DOLTHUB_URL =
  'https://www.dolthub.com/repositories/dolthub/hospital-price-transparency';

const RESERVED_IDS = new Set([
  'milwaukee-mri-same-insurer',
  'jackson-colonoscopy-cash',
  'hollywood-mri-medicare',
  'san-francisco-csection',
  'knee-replacement-spain',
  'boston-mri-same-building',
  'philadelphia-pregnancy-test',
  'hip-replacement-international',
  'aurora-mri',
  'ummc-colonoscopy',
  'memorial-regional-mri',
  'sutter-cpmc-csection',
  'mass-general-mri',
  'penn-pregnancy-test',
]);

// =========================================================================
// Relatable CPT & DRG codes in DoltHub CMS Hospital MRF
// =========================================================================
const MRF_CODES = [
  {
    code: '70553',
    billingCode: 'CPT 70553',
    procedure: 'Brain MRI (With & Without Contrast)',
    shortName: 'Brain MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 250,
    maxRate: 14000,
    medicareRefType: 'phys',
  },
  {
    code: '70551',
    billingCode: 'CPT 70551',
    procedure: 'Brain MRI (Without Contrast)',
    shortName: 'Brain MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 200,
    maxRate: 12000,
    medicareRefType: 'phys',
  },
  {
    code: '73721',
    billingCode: 'CPT 73721',
    procedure: 'Knee MRI Scan',
    shortName: 'Knee MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 200,
    maxRate: 11000,
    medicareRefType: 'phys',
  },
  {
    code: '72148',
    billingCode: 'CPT 72148',
    procedure: 'Lower Back (Lumbar) MRI',
    shortName: 'Lumbar Spine MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 200,
    maxRate: 11000,
    medicareRefType: 'phys',
  },
  {
    code: '74177',
    billingCode: 'CPT 74177',
    procedure: 'Abdomen & Pelvis CT Scan',
    shortName: 'Abdominal CT Scan',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 200,
    maxRate: 12000,
    medicareRefType: 'phys',
  },
  {
    code: '70450',
    billingCode: 'CPT 70450',
    procedure: 'Head CT Scan',
    shortName: 'Head CT Scan',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 150,
    maxRate: 9000,
    medicareRefType: 'phys',
  },
  {
    code: '71260',
    billingCode: 'CPT 71260',
    procedure: 'Chest CT Scan (With Contrast)',
    shortName: 'Chest CT Scan',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 150,
    maxRate: 10000,
    medicareRefType: 'phys',
  },
  {
    code: '76700',
    billingCode: 'CPT 76700',
    procedure: 'Complete Abdominal Ultrasound',
    shortName: 'Abdominal Ultrasound',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 100,
    maxRate: 5500,
    medicareRefType: 'phys',
  },
  {
    code: '77067',
    billingCode: 'CPT 77067',
    procedure: 'Screening Mammogram',
    shortName: 'Screening Mammogram',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minRate: 80,
    maxRate: 2500,
    medicareRefType: 'phys',
  },
  {
    code: '93306',
    billingCode: 'CPT 93306',
    procedure: 'Complete Echocardiogram',
    shortName: 'Echocardiogram',
    category: 'imaging',
    neutralCategory: 'Cardiac Care',
    minRate: 200,
    maxRate: 9500,
  },
  {
    code: '45378',
    billingCode: 'CPT 45378',
    procedure: 'Diagnostic Colonoscopy',
    shortName: 'Diagnostic Colonoscopy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    minRate: 300,
    maxRate: 12000,
    medicareRefType: 'opps',
    apc: '5313',
  },
  {
    code: '45380',
    billingCode: 'CPT 45380',
    procedure: 'Colonoscopy with Biopsy',
    shortName: 'Colonoscopy w/ Biopsy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    minRate: 350,
    maxRate: 14000,
    medicareRefType: 'opps',
    apc: '5313',
  },
  {
    code: '43239',
    billingCode: 'CPT 43239',
    procedure: 'Upper GI Endoscopy with Biopsy',
    shortName: 'Upper GI Endoscopy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    minRate: 300,
    maxRate: 12000,
    medicareRefType: 'opps',
    apc: '5302',
  },
  {
    code: '99283',
    billingCode: 'CPT 99283',
    procedure: 'Level 3 Emergency Room Visit',
    shortName: 'Level 3 ER Visit',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
    minRate: 150,
    maxRate: 8000,
  },
  {
    code: '99284',
    billingCode: 'CPT 99284',
    procedure: 'Level 4 Emergency Room Visit',
    shortName: 'Level 4 ER Visit',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
    minRate: 250,
    maxRate: 12000,
  },
  {
    code: '99285',
    billingCode: 'CPT 99285',
    procedure: 'Level 5 Emergency Room Visit',
    shortName: 'Level 5 ER Visit',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
    minRate: 350,
    maxRate: 16000,
  },
  {
    code: '59510',
    billingCode: 'CPT 59510',
    procedure: 'Cesarean (C-Section) Delivery',
    shortName: 'C-Section Delivery',
    category: 'surgery',
    neutralCategory: 'Maternity & Delivery',
    minRate: 1500,
    maxRate: 60000,
  },
  {
    code: '59400',
    billingCode: 'CPT 59400',
    procedure: 'Vaginal Childbirth Delivery',
    shortName: 'Vaginal Delivery',
    category: 'surgery',
    neutralCategory: 'Maternity & Delivery',
    minRate: 1200,
    maxRate: 42000,
  },
  {
    code: '44970',
    billingCode: 'CPT 44970',
    procedure: 'Laparoscopic Appendectomy',
    shortName: 'Appendectomy',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 1200,
    maxRate: 50000,
    medicareRefType: 'opps',
    apc: '5361',
  },
  {
    code: '47562',
    billingCode: 'CPT 47562',
    procedure: 'Laparoscopic Gallbladder Removal',
    shortName: 'Gallbladder Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 1500,
    maxRate: 55000,
    medicareRefType: 'opps',
    apc: '5361',
  },
  {
    code: '66984',
    billingCode: 'CPT 66984',
    procedure: 'Cataract Eye Surgery',
    shortName: 'Cataract Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 800,
    maxRate: 24000,
    medicareRefType: 'opps',
    apc: '5491',
  },
  {
    code: '29881',
    billingCode: 'CPT 29881',
    procedure: 'Knee Arthroscopy (Meniscus Surgery)',
    shortName: 'Knee Arthroscopy',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 1000,
    maxRate: 38000,
    medicareRefType: 'opps',
    apc: '5113',
  },
  {
    code: '49505',
    billingCode: 'CPT 49505',
    procedure: 'Inguinal Hernia Repair',
    shortName: 'Hernia Repair',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 1000,
    maxRate: 38000,
    medicareRefType: 'opps',
    apc: '5341',
  },
  {
    code: '64721',
    billingCode: 'CPT 64721',
    procedure: 'Carpal Tunnel Release Surgery',
    shortName: 'Carpal Tunnel Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 600,
    maxRate: 22000,
    medicareRefType: 'opps',
    apc: '5431',
  },
  {
    code: '27447',
    billingCode: 'CPT 27447',
    procedure: 'Total Knee Replacement',
    shortName: 'Knee Replacement',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 4000,
    maxRate: 95000,
    medicareRefType: 'ipps',
    drg: '470',
  },
  {
    code: '27130',
    billingCode: 'CPT 27130',
    procedure: 'Total Hip Replacement',
    shortName: 'Hip Replacement',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 4000,
    maxRate: 95000,
    medicareRefType: 'ipps',
    drg: '470',
  },
  {
    code: '470',
    billingCode: 'DRG 470',
    procedure: 'Major Hip or Knee Replacement',
    shortName: 'Joint Replacement',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minRate: 6000,
    maxRate: 110000,
    medicareRefType: 'ipps',
    drg: '470',
  },
  {
    code: '80053',
    billingCode: 'CPT 80053',
    procedure: 'Comprehensive Metabolic Blood Panel',
    shortName: 'Metabolic Blood Panel',
    category: 'lab',
    neutralCategory: 'Diagnostic & Lab',
    minRate: 15,
    maxRate: 1200,
  },
  {
    code: '85025',
    billingCode: 'CPT 85025',
    procedure: 'Complete Blood Count (CBC)',
    shortName: 'Complete Blood Count',
    category: 'lab',
    neutralCategory: 'Diagnostic & Lab',
    minRate: 12,
    maxRate: 900,
  },
];

// High-acuity CMS CY 2024 Inpatient DRGs for Same-City REAL Medicare Total Paid comparisons (Avg_Tot_Pymt_Amt ONLY!)
const CMS_SAME_CITY_PAID_DRGS = [
  { code: '470', procedure: 'Major Hip or Knee Replacement', shortName: 'Joint Replacement', category: 'surgery', neutralCategory: 'Surgical Care' },
  { code: '460', procedure: 'Spinal Fusion Surgery', shortName: 'Spinal Fusion', category: 'surgery', neutralCategory: 'Surgical Care' },
  { code: '291', procedure: 'Heart Failure Hospitalization', shortName: 'Heart Failure Stay', category: 'outpatient', neutralCategory: 'Cardiac Care' },
  { code: '871', procedure: 'Severe Sepsis Hospitalization', shortName: 'Sepsis Treatment', category: 'outpatient', neutralCategory: 'Emergency & Inpatient' },
  { code: '280', procedure: 'Heart Attack Hospitalization', shortName: 'Heart Attack Care', category: 'outpatient', neutralCategory: 'Cardiac Care' },
  { code: '236', procedure: 'Coronary Artery Bypass Surgery', shortName: 'Heart Bypass', category: 'surgery', neutralCategory: 'Cardiac Care' },
  { code: '219', procedure: 'Heart Valve Surgery', shortName: 'Heart Valve Surgery', category: 'surgery', neutralCategory: 'Cardiac Care' },
  { code: '064', procedure: 'Stroke & Brain Hemorrhage Care', shortName: 'Stroke Care', category: 'outpatient', neutralCategory: 'Emergency & Inpatient' },
  { code: '193', procedure: 'Pneumonia Hospitalization', shortName: 'Pneumonia Stay', category: 'outpatient', neutralCategory: 'Emergency & Inpatient' },
  { code: '330', procedure: 'Major Bowel Surgery', shortName: 'Bowel Surgery', category: 'surgery', neutralCategory: 'Surgical Care' },
];

// =========================================================================
// Helpers & Strict Classifiers
// =========================================================================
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

function cleanCity(raw) {
  if (!raw) return '';
  const s = String(raw).trim().replace(/\s+/g, ' ');
  return s
    .toLowerCase()
    .replace(/(^|[\s-])([a-z])/g, (_, p1, p2) => p1 + p2.toUpperCase())
    .replace(/\bSt\b(?!\.)/g, 'St.')
    .replace(/\bFt\b(?!\.)/g, 'Ft.');
}

function formatProcInline(proc) {
  return proc
    .toLowerCase()
    .replace(/\bmri\b/g, 'MRI')
    .replace(/\bct\b/g, 'CT')
    .replace(/\bgi\b/g, 'GI')
    .replace(/\ber\b/g, 'ER')
    .replace(/\bcbc\b/g, 'CBC')
    .replace(/\bc-section\b/g, 'C-section');
}

function withArticle(phrase) {
  const trimmed = phrase.trim();
  if (/^(urolog|urinar|united|univ)/i.test(trimmed)) return `a ${trimmed}`;
  if (/^([aeiou]|mri\b|er\b)/i.test(trimmed)) return `an ${trimmed}`;
  return `a ${trimmed}`;
}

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
    /\b(abbott|sutter|mills-peninsula|swedish medical|kettering|northern light|charleston area|queen'?s medical|roper hospital|tucson medical|southeast health|hillcrest medical|asante|wellstar|health system|intermountain|banner|atrium|northwell|ochsner|geisinger|forrest general|aurora|spectrum|advocate|corewell|sentara|novant|inova|piedmont|memorial hermann|utah valley|sharp\b|scripps)\b/i.test(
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

/**
 * Classifies a DoltHub payer string strictly into real money categories:
 *   - Discards gross/list/chargemaster/min/max/unrecognized entries!
 *   - Returns { family, planLabel, isCash }
 *   - Excludes Kaiser (hybrid hospital-insurer brand) to avoid hospital-name collisions.
 */
function parseDoltPayer(raw) {
  if (!raw) return null;
  const s = String(raw).trim().replace(/\s+/g, ' ');
  const upper = s.toUpperCase();

  // Strictly reject any gross/chargemaster/list/min/max row
  if (/\b(GROSS|CHARGE|LIST|STANDARD|MAX|MIN|DE-?IDENTIFIED|AVG|AVERAGE)\b/i.test(upper)) {
    return null;
  }

  // Discounted self-pay / cash
  if (
    upper === 'CASH' ||
    upper === 'CASH PRICE' ||
    upper === 'SELF PAY' ||
    upper === 'SELF-PAY' ||
    upper === 'DISCOUNTED CASH'
  ) {
    return { family: 'CASH', planLabel: 'Uninsured Cash Price', isCash: true };
  }

  // Detect major commercial insurer family
  let family = null;
  if (/\bAETNA\b/i.test(s)) family = 'Aetna';
  else if (/\bCIGNA\b/i.test(s)) family = 'Cigna';
  else if (/\bHUMANA\b/i.test(s)) family = 'Humana';
  else if (/\b(UHC|UNITED\s*HEALTH|UNITEDHEALTHCARE|UNITED\s+(PPO|HMO|POS|EPO|COMMERCIAL|SIGNATURE|CHOICE|OPTIONS|NAVIGATE|MEDICARE))\b/i.test(s)) {
    family = 'UnitedHealthcare';
  } else if (/\b(BCBS|BLUE\s*CROSS|BLUE\s*SHIELD|ANTHEM|HIGHMARK|CAREFIRST|PREMERA|REGENCE|WELLMARK|HORIZON\s+BLUE|FLORIDA\s+BLUE)\b/i.test(s)) {
    family = 'Blue Cross Blue Shield';
  } else if (/\bMULTIPLAN\b/i.test(s)) family = 'MultiPlan';
  else if (/\bFIRST\s*HEALTH\b/i.test(s)) family = 'First Health';
  else if (/\bMOLINA\b/i.test(s)) family = 'Molina Healthcare';
  else if (/\b(AMBETTER|CENTENE)\b/i.test(s)) family = 'Ambetter';
  else if (/\bTRICARE\b/i.test(s)) family = 'TRICARE';
  else if (/\bOSCAR\b/i.test(s)) family = 'Oscar Health';
  else if (/\bHEALTH\s*NET\b/i.test(s)) family = 'Health Net';
  else if (/\bEMBLEM\b/i.test(s)) family = 'EmblemHealth';
  else if (/\bMEDICA\b/i.test(s)) family = 'Medica';

  if (!family) return null;

  // Detect specific plan tier for Same Insurer comparisons!
  let tier = null;
  if (/\bMEDICARE\s*ADVANTAGE|\bMA\b|\bMEDICARE\b/i.test(s)) tier = 'Medicare Advantage';
  else if (/\bMEDICAID\b/i.test(s)) tier = 'Medicaid Plan';
  else if (/\bOUT[\s-]*OF[\s-]*NETWORK|\bOON\b/i.test(s)) tier = 'Out-of-Network Plan';
  else if (/\bEXCHANGE|\bMARKETPLACE|\bACA\b/i.test(s)) tier = 'ACA Exchange';
  else if (/\bFEP\b/i.test(s)) tier = 'Federal Employee (FEP)';
  else if (/\bHMO\b/i.test(s) && !/\bPPO\b/i.test(s)) tier = 'HMO';
  else if (/\bPPO\b/i.test(s) && !/\bHMO\b/i.test(s)) tier = 'PPO';
  else if (/\bPOS\b/i.test(s)) tier = 'POS';
  else if (/\bEPO\b/i.test(s)) tier = 'EPO';
  else if (/\bINDEMNITY\b/i.test(s)) tier = 'Indemnity';
  else if (/\bCHOICE\s*PLUS\b/i.test(s)) tier = 'Choice Plus';
  else if (/\bSIGNATURE\b/i.test(s)) tier = 'Signature Plan';
  else if (/\bCOMMERCIAL\b/i.test(s)) tier = 'Commercial';

  const planLabel = tier ? `${family} ${tier}` : family;
  return { family, tier: tier || 'Standard', planLabel, isCash: false };
}

function computeSlider(anchorPrice, targetPrice, seedStr) {
  const minVal = Math.min(anchorPrice, targetPrice);
  const maxVal = Math.max(anchorPrice, targetPrice);

  let step = 50;
  if (maxVal >= 100000) step = 1000;
  else if (maxVal >= 40000) step = 500;
  else if (maxVal >= 15000) step = 250;
  else if (maxVal >= 5000) step = 100;
  else if (maxVal >= 1500) step = 50;
  else if (maxVal >= 400) step = 25;
  else step = 10;

  const h = hashStr(seedStr);
  const headroomFactor = 1.28 + ((h % 51) / 100);
  const floorFactor = 0.35 + (((h >> 4) % 25) / 100);

  let sliderMin = Math.floor((minVal * floorFactor) / step) * step;
  if (sliderMin < step) sliderMin = Math.max(5, Math.floor((minVal * 0.5) / step) * step);
  if (sliderMin >= minVal) sliderMin = Math.max(0, Math.floor((minVal - step) / step) * step);

  let sliderMax = Math.ceil((maxVal * headroomFactor) / step) * step;
  if (sliderMax <= maxVal + step) sliderMax = Math.ceil((maxVal + step * 3) / step) * step;

  let sliderInitial = Math.round((anchorPrice * (1.35 + ((h % 30) / 100))) / step) * step;
  if (sliderInitial <= sliderMin) sliderInitial = sliderMin + step;
  if (sliderInitial >= sliderMax) sliderInitial = sliderMax - step;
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
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
    }
  }
}

async function queryDoltHub(sql) {
  const url = `${DOLTHUB_API}?q=${encodeURIComponent(sql)}`;
  const data = await fetchJSON(url);
  if (data.query_execution_status !== 'Success') {
    throw new Error(`DoltHub SQL error: ${data.query_execution_message}`);
  }
  return data.rows || [];
}

async function mapConcurrent(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

// =========================================================================
// Strict Anti-Spoiler + Anonymization + ZERO-CHARGEMASTER Validator
// =========================================================================
const FORBIDDEN_PROMPT_PATTERNS = [
  /×/i,
  /\b\d+(\.\d+)?x\b/i,
  /\bmarkup\b/i,
  /\bbeats insurance\b/i,
  /\bfacility fee trap\b/i,
  /\bshock(ing)?\b/i,
  /\bparadox\b/i,
  /\barbitrage\b/i,
  /\bovercharg/i,
  /\binflat/i,
];

const BANNED_CHARGEMASTER_RE =
  /chargemaster|billed charge|submitted charge|gross charge|sticker price|list price|uninsured list/i;

const BANNED_DEGREE_RE = /(?:\bDr\.\s|\bM\.D\.|\bD\.O\.)/;

const BANNED_INSTITUTION_RE =
  /\b(Aurora St|Aurora Health|Mass General|Massachusetts General|Sutter|California Pacific|CPMC|University of |Univ\.? of |Memorial Regional|HCA\b|Moffitt|Cedars-?Sinai|Mayo\b|Cleveland Clinic|Mount Sinai|NYU|Langone|Kaiser|Stanford Health|Johns Hopkins|Baptist Health|Baptist Medical|AdventHealth|Providence Health|Providence Hospital|Ascension|Baylor|Methodist Hospital|Mercy Hospital|Mercy Medical|Banner Health|Atrium Health|Intermountain|Northwell|Ochsner|Presbyterian|Montefiore|UCSF|UCLA|UPMC|St\.?\s+(Luke|Jude|Francis|Joseph'?s|Mary|Vincent|Mark|Clair|Dominic)|Saint\s+(Luke|Jude|Francis|Joseph|Mary|Vincent)|Sacred Heart|Samaritan|Grady Memorial|Parkland|Temple University|Brigham|Christus|TriStar|Bon Secours|Abbott Northwestern|Froedtert|Geisinger|Kettering Health|Wellstar|CCN\s+\d|NPI\s+\d)/i;

function validateRound(round) {
  // 1. ZERO role: 'sticker' allowed anywhere!
  for (const p of round.prices) {
    if (p.role === 'sticker') {
      throw new Error(`CHARGEMASTER ROLE in ${round.id}: price "${p.label}" has role='sticker'`);
    }
  }

  // 2. Check all text fields for chargemaster wording AND institution-name leaks
  const fields = [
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
    ...round.prices.flatMap((p, i) => [
      [`prices[${i}].label`, p.label],
      [`prices[${i}].sublabel`, p.sublabel || ''],
    ]),
  ];

  for (const [field, val] of fields) {
    if (BANNED_CHARGEMASTER_RE.test(val)) {
      throw new Error(`CHARGEMASTER WORDING in ${round.id}.${field}: "${val}"`);
    }
    if (BANNED_INSTITUTION_RE.test(val) || BANNED_DEGREE_RE.test(val)) {
      throw new Error(`INSTITUTION LEAK in ${round.id}.${field}: "${val}"`);
    }
  }

  // 3. Anti-spoiler checks
  const targetFmt = fmtUSD(round.targetPrice);
  const targetStr = String(round.targetPrice);
  for (const [field, val] of [
    ['promptTitle', round.promptTitle],
    ['promptQuestion', round.promptQuestion],
  ]) {
    if (val.includes(targetFmt) || (round.targetPrice >= 100 && val.includes(targetStr))) {
      throw new Error(`SPOILER in ${round.id}.${field}: contains target ${targetFmt}`);
    }
    if (field === 'promptTitle' && val.includes('$')) {
      throw new Error(`SPOILER in ${round.id}.promptTitle: contains $`);
    }
    for (const pat of FORBIDDEN_PROMPT_PATTERNS) {
      if (pat.test(val)) {
        throw new Error(`SPOILER in ${round.id}.${field}: matched ${pat} in "${val}"`);
      }
    }
  }

  // 4. Math / slider / price consistency
  if (!(round.sliderMin < round.targetPrice && round.targetPrice < round.sliderMax)) {
    throw new Error(`SLIDER invalid in ${round.id}`);
  }
  if (!(round.sliderMin <= round.anchorPrice && round.anchorPrice <= round.sliderMax)) {
    throw new Error(`ANCHOR outside slider in ${round.id}`);
  }
  const amounts = round.prices.map((p) => p.amount);
  if (!amounts.includes(round.anchorPrice) || !amounts.includes(round.targetPrice)) {
    throw new Error(`PRICES missing anchor or target in ${round.id}`);
  }
  if (new Set(amounts).size !== amounts.length) {
    throw new Error(`DUPLICATE prices in ${round.id}`);
  }
  for (let i = 1; i < amounts.length; i++) {
    if (amounts[i] < amounts[i - 1]) throw new Error(`UNSORTED prices in ${round.id}`);
  }
}

// =========================================================================
// Main Fetch & Curate Pipeline
// =========================================================================
async function main() {
  console.log('1/4 Fetching real CY 2024 CMS Medicare Allowed / Paid baselines (NO billed charges)...');

  // National/state real Medicare Allowed averages for OPPS APCs
  const uniqueApcs = [...new Set(MRF_CODES.filter((c) => c.apc).map((c) => c.apc))];
  const oppsMedicareByState = new Map(); // apc -> Map<state, medianAllowed>
  const oppsMedicareNat = new Map();
  await mapConcurrent(uniqueApcs, 6, async (apc) => {
    const raw = await fetchJSON(`${CMS_OUTPATIENT_API}?filter[APC_Cd]=${apc}&size=2000`);
    const byState = new Map();
    const all = [];
    for (const r of Array.isArray(raw) ? raw : []) {
      const st = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      if (!/^[A-Z]{2}$/.test(st) || allowed < 200) continue;
      all.push(allowed);
      if (!byState.has(st)) byState.set(st, []);
      byState.get(st).push(allowed);
    }
    const med = (arr) => {
      const s = [...arr].sort((a, b) => a - b);
      return s[Math.floor(s.length / 2)];
    };
    const stMed = new Map();
    for (const [st, arr] of byState.entries()) stMed.set(st, med(arr));
    oppsMedicareByState.set(apc, stMed);
    if (all.length > 0) oppsMedicareNat.set(apc, med(all));
  });

  // Real CY 2024 CMS Medicare Allowed for Imaging / Cardiac CPTs (IDTF global)
  const physCpts = MRF_CODES.filter((c) => c.medicareRefType === 'phys');
  const physMedicareByState = new Map(); // cpt -> Map<state, medianAllowed>
  const physMedicareNat = new Map();
  await mapConcurrent(physCpts, 4, async (cfg) => {
    try {
      const raw = await fetchJSON(
        `${CMS_PHYS_API}?filter[Rndrng_Prvdr_Type]=Independent%20Diagnostic%20Testing%20Facility%20(IDTF)&filter[HCPCS_Cd]=${cfg.code}&size=250`
      );
      const byState = new Map();
      const all = [];
      for (const r of Array.isArray(raw) ? raw : []) {
        const st = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
        const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
        if (!/^[A-Z]{2}$/.test(st) || allowed < 60) continue;
        all.push(allowed);
        if (!byState.has(st)) byState.set(st, []);
        byState.get(st).push(allowed);
      }
      const med = (arr) => {
        const s = [...arr].sort((a, b) => a - b);
        return s[Math.floor(s.length / 2)];
      };
      const stMed = new Map();
      for (const [st, arr] of byState.entries()) stMed.set(st, med(arr));
      physMedicareByState.set(cfg.code, stMed);
      if (all.length > 0) physMedicareNat.set(cfg.code, med(all));
      console.log(`  IDTF baseline CPT ${cfg.code}: ${all.length} rows`);
    } catch (e) {
      console.warn(`  IDTF baseline CPT ${cfg.code} skipped: ${e.message}`);
    }
  });

  // Real CY 2024 CMS Inpatient Medicare Total Paid (Avg_Tot_Pymt_Amt ONLY!) for Same-City & DRG 470 baseline
  const ippsMedicareByDrg = new Map();
  const drg470ByState = new Map();
  await mapConcurrent(CMS_SAME_CITY_PAID_DRGS, 6, async (drg) => {
    const raw = await fetchJSON(`${CMS_INPATIENT_API}?filter[DRG_Cd]=${drg.code}&size=2500`);
    const rows = [];
    for (const r of Array.isArray(raw) ? raw : []) {
      const city = cleanCity(r.Rndrng_Prvdr_City);
      const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      const discharges = Number(r.Tot_Dschrgs);
      const totalPaid = Math.round(Number(r.Avg_Tot_Pymt_Amt));
      const mdcrPaid = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
      if (!city || !/^[A-Z]{2}$/.test(state) || discharges < 15 || totalPaid < 4000 || mdcrPaid < 3000) continue;
      rows.push({
        ccn: String(r.Rndrng_Prvdr_CCN || '').trim(),
        rawName: r.Rndrng_Prvdr_Org_Name,
        facilityCat: classifyFacility(r.Rndrng_Prvdr_Org_Name),
        city,
        state,
        cityState: `${city}, ${state}`,
        discharges,
        totalPaid,
        mdcrPaid,
        meta: drg,
      });
      if (drg.code === '470') {
        if (!drg470ByState.has(state)) drg470ByState.set(state, []);
        drg470ByState.get(state).push(totalPaid);
      }
    }
    ippsMedicareByDrg.set(drg.code, rows);
  });
  console.log(`  Loaded real Medicare Paid/Allowed baselines across ${uniqueApcs.length} APCs, ${physCpts.length} imaging CPTs, ${CMS_SAME_CITY_PAID_DRGS.length} DRGs.`);

  console.log('2/4 Fetching real commercial & self-pay MRF rates from DoltHub across 29 CPT/DRG codes...');
  const sameBuildingCands = [];
  const cashCands = [];
  const sameInsurerCands = [];
  const medicareMarkupCands = [];
  const sameCityMrfCands = [];

  await mapConcurrent(MRF_CODES, 4, async (cfg) => {
    // Paginate cleanly with LIMIT 500 across 3 offsets to get wide multi-state hospital diversity!
    const allPriceRows = [];
    for (const off of [0, 500, 1200]) {
      try {
        const chunk = await queryDoltHub(`
          SELECT code, npi_number, payer, price
          FROM prices
          WHERE code = '${cfg.code}'
            AND price >= ${cfg.minRate}
            AND price <= ${cfg.maxRate}
          LIMIT 500 OFFSET ${off}
        `);
        if (chunk.length === 0) break;
        allPriceRows.push(...chunk);
        if (chunk.length < 500) break;
      } catch {
        break;
      }
    }
    if (allPriceRows.length === 0) return;

    const npis = [...new Set(allPriceRows.map((r) => String(r.npi_number || '').trim()).filter(Boolean))];
    const hospMap = new Map();
    // Batch hospital lookups in chunks of 80 NPIs
    for (let i = 0; i < npis.length; i += 80) {
      const slice = npis.slice(i, i + 80);
      const inList = slice.map((n) => `'${n.replace(/'/g, '')}'`).join(',');
      try {
        const hRows = await queryDoltHub(`
          SELECT npi_number, name, city, state, publish_date
          FROM hospitals
          WHERE npi_number IN (${inList})
        `);
        for (const h of hRows) {
          hospMap.set(String(h.npi_number).trim(), h);
        }
      } catch {
        // continue with partial batch
      }
    }

    // Organize parsed real negotiated/cash rates per hospital
    const byHosp = new Map();
    for (const pr of allPriceRows) {
      const parsed = parseDoltPayer(pr.payer);
      if (!parsed) continue;
      const npi = String(pr.npi_number).trim();
      const h = hospMap.get(npi);
      if (!h || !h.name || !h.city || !h.state) continue;
      const state = String(h.state).trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(state)) continue;
      const city = cleanCity(h.city);
      if (city.length < 2) continue;
      if (
        (cfg.category === 'surgery' || cfg.neutralCategory === 'Maternity & Delivery') &&
        /\burgent\s*care\b/i.test(h.name)
      ) {
        continue;
      }
      const price = Math.round(Number(pr.price));
      if (!Number.isFinite(price) || price < cfg.minRate || price > cfg.maxRate) continue;

      if (!byHosp.has(npi)) {
        byHosp.set(npi, {
          npi,
          facilityCat: classifyFacility(h.name),
          city,
          state,
          cityState: `${city}, ${state}`,
          publishYear: String(h.publish_date || '2021').slice(0, 4) || '2021',
          cash: null,
          byFamily: new Map(), // family -> Map<planLabel, price>
          cfg,
        });
      }
      const entry = byHosp.get(npi);
      if (parsed.isCash) {
        entry.cash = entry.cash === null ? price : Math.min(entry.cash, price);
      } else {
        if (!entry.byFamily.has(parsed.family)) entry.byFamily.set(parsed.family, new Map());
        const famMap = entry.byFamily.get(parsed.family);
        // Keep highest clean price per distinct plan label (avoid duplicate plan noise)
        if (!famMap.has(parsed.planLabel) || price > famMap.get(parsed.planLabel)) {
          famMap.set(parsed.planLabel, price);
        }
      }
    }

    // Build candidates from this code's hospitals
    const cityHospSummary = new Map(); // cityState -> [{ entry, topPayer, topPrice, medPrice }]
    for (const entry of byHosp.values()) {
      // One representative commercial price per insurer family
      const famRates = [];
      for (const [family, planMap] of entry.byFamily.entries()) {
        const plans = [...planMap.entries()].sort((a, b) => a[1] - b[1]);
        // Pick median/representative plan for cross-insurer comparisons
        const rep = plans[plans.length - 1];
        famRates.push({ family, label: family, price: rep[1] });

        // Check SAME INSURER (2 distinct plan tiers inside same insurer family at this hospital!)
        if (plans.length >= 2) {
          const lowP = plans[0];
          const highP = plans[plans.length - 1];
          const ratio = highP[1] / lowP[1];
          const gap = highP[1] - lowP[1];
          const minGap = cfg.category === 'lab' ? 40 : 400;
          if (
            lowP[0] !== highP[0] &&
            ratio >= 1.85 &&
            ratio <= 8.5 &&
            gap >= minGap &&
            !/Medicaid/i.test(lowP[0]) // compare commercial/MA tiers, not Medicaid vs commercial
          ) {
            sameInsurerCands.push({
              entry,
              family,
              lowLabel: lowP[0],
              lowPrice: lowP[1],
              highLabel: highP[0],
              highPrice: highP[1],
              midPlan: plans.length >= 3 ? plans[Math.floor(plans.length / 2)] : null,
              ratio,
              gap,
              score: ratio * 15 + Math.log10(gap) * 6,
            });
          }
        }
      }

      famRates.sort((a, b) => a.price - b.price);

      // Check CASH BEATS INSURANCE (real discounted self-pay strictly below commercial insurers)
      if (entry.cash !== null && famRates.length >= 2) {
        const topComm = famRates[famRates.length - 1];
        const midComm = famRates.find((f) => f.price > entry.cash * 1.15 && f.price < topComm.price * 0.92);
        const ratio = topComm.price / entry.cash;
        const gap = topComm.price - entry.cash;
        const minGap = cfg.category === 'lab' ? 50 : 350;
        if (ratio >= 1.75 && ratio <= 9.0 && gap >= minGap) {
          cashCands.push({
            entry,
            cashPrice: entry.cash,
            midPayer: midComm ? midComm.family : null,
            midPrice: midComm ? midComm.price : null,
            topPayer: topComm.family,
            topPrice: topComm.price,
            ratio,
            gap,
            score: ratio * 14 + Math.log10(gap) * 6,
          });
        }
      }

      // Check SAME BUILDING (Commercial Insurer A vs Commercial Insurer B inside same hospital)
      if (famRates.length >= 2) {
        const lowComm = famRates[0];
        const highComm = famRates[famRates.length - 1];
        const midComm = famRates.length >= 3 ? famRates[Math.floor(famRates.length / 2)] : null;
        const ratio = highComm.price / lowComm.price;
        const gap = highComm.price - lowComm.price;
        const minGap = cfg.category === 'lab' ? 50 : 450;
        if (lowComm.family !== highComm.family && ratio >= 2.15 && ratio <= 9.5 && gap >= minGap) {
          sameBuildingCands.push({
            entry,
            lowPayer: lowComm.family,
            lowPrice: lowComm.price,
            midPayer: midComm && midComm.family !== lowComm.family && midComm.family !== highComm.family ? midComm.family : null,
            midPrice: midComm ? midComm.price : null,
            highPayer: highComm.family,
            highPrice: highComm.price,
            ratio,
            gap,
            score: ratio * 12 + Math.log10(gap) * 6 + (famRates.length >= 3 ? 8 : 0),
          });
        }
      }

      // Check MEDICARE MARKUP (Real CY 2024 CMS Medicare Allowed/Paid vs Real Commercial Negotiated Rate!)
      if (famRates.length >= 1 && cfg.medicareRefType) {
        let mdcrAmt = null;
        let mdcrDesc = '';
        if (cfg.medicareRefType === 'phys') {
          mdcrAmt = physMedicareByState.get(cfg.code)?.get(entry.state) || physMedicareNat.get(cfg.code);
          mdcrDesc = `CY 2024 CMS Medicare allowed rate (${entry.state})`;
        } else if (cfg.medicareRefType === 'opps' && cfg.apc) {
          mdcrAmt = oppsMedicareByState.get(cfg.apc)?.get(entry.state) || oppsMedicareNat.get(cfg.apc);
          mdcrDesc = `CY 2024 CMS Medicare OPPS allowed rate (${entry.state})`;
        } else if (cfg.medicareRefType === 'ipps' && cfg.drg === '470') {
          const arr = drg470ByState.get(entry.state);
          if (arr && arr.length > 0) {
            const s = [...arr].sort((a, b) => a - b);
            mdcrAmt = s[Math.floor(s.length / 2)];
            mdcrDesc = `CY 2024 CMS Medicare IPPS avg paid (${entry.state})`;
          }
        }
        if (mdcrAmt && mdcrAmt > 60) {
          const topComm = famRates[famRates.length - 1];
          const midComm = famRates.find((f) => f.price > mdcrAmt * 1.3 && f.price < topComm.price * 0.9);
          const ratio = topComm.price / mdcrAmt;
          const gap = topComm.price - mdcrAmt;
          if (ratio >= 2.6 && ratio <= 12.0 && gap >= 600) {
            medicareMarkupCands.push({
              entry,
              mdcrAmt,
              mdcrDesc,
              midPayer: midComm ? midComm.family : null,
              midPrice: midComm ? midComm.price : null,
              topPayer: topComm.family,
              topPrice: topComm.price,
              ratio,
              gap,
              score: ratio * 12 + Math.log10(gap) * 6,
            });
          }
        }
      }

      // Collect for Same-City Commercial Hospital-vs-Hospital comparisons
      if (famRates.length >= 1) {
        if (!cityHospSummary.has(entry.cityState)) cityHospSummary.set(entry.cityState, []);
        cityHospSummary.get(entry.cityState).push({
          entry,
          lowPayer: famRates[0].family,
          lowPrice: famRates[0].price,
          highPayer: famRates[famRates.length - 1].family,
          highPrice: famRates[famRates.length - 1].price,
        });
      }
    }

    // Build Same-City Commercial MRF hospital pairs
    for (const [cityState, list] of cityHospSummary.entries()) {
      if (list.length < 2) continue;
      // Compare lowest commercial rate at Hosp A vs highest commercial rate at Hosp B (distinct NPIs)
      const byLow = [...list].sort((a, b) => a.lowPrice - b.lowPrice);
      const byHigh = [...list].sort((a, b) => b.highPrice - a.highPrice);
      const lowH = byLow[0];
      const highH = byHigh.find((x) => x.entry.npi !== lowH.entry.npi);
      if (!highH) continue;
      const ratio = highH.highPrice / lowH.lowPrice;
      const gap = highH.highPrice - lowH.lowPrice;
      const minGap = cfg.category === 'lab' ? 50 : 600;
      if (ratio >= 2.2 && ratio <= 9.5 && gap >= minGap) {
        sameCityMrfCands.push({
          kind: 'mrf',
          cfg,
          cityState,
          city: lowH.entry.city,
          state: lowH.entry.state,
          lowH,
          highH,
          ratio,
          gap,
          score: 30 + ratio * 14 + Math.log10(gap) * 6,
        });
      }
    }

    console.log(
      `  ${cfg.billingCode} (${cfg.shortName}): ${byHosp.size} hospitals | cum: bldg=${sameBuildingCands.length} cash=${cashCands.length} sameIns=${sameInsurerCands.length} mdcr=${medicareMarkupCands.length} cityMrf=${sameCityMrfCands.length}`
    );
  });

  // Also gather Same-City REAL Medicare Total Paid (Avg_Tot_Pymt_Amt ONLY!) pairs from CY 2024 CMS Inpatient
  const sameCityMedicarePaidCands = [];
  for (const [drgCode, rows] of ippsMedicareByDrg.entries()) {
    const byCity = new Map();
    for (const r of rows) {
      if (!byCity.has(r.cityState)) byCity.set(r.cityState, []);
      byCity.get(r.cityState).push(r);
    }
    for (const [cityState, list] of byCity.entries()) {
      if (list.length < 2) continue;
      const sorted = [...list].sort((a, b) => a.totalPaid - b.totalPaid);
      const low = sorted[0];
      const high = sorted[sorted.length - 1];
      if (low.ccn === high.ccn) continue;
      const ratio = high.totalPaid / low.totalPaid;
      const gap = high.totalPaid - low.totalPaid;
      if (ratio >= 1.85 && ratio <= 4.5 && gap >= 8000) {
        sameCityMedicarePaidCands.push({
          kind: 'cms-paid',
          drgCode,
          meta: low.meta,
          cityState,
          city: low.city,
          state: low.state,
          low,
          high,
          ratio,
          gap,
          score: ratio * 18 + Math.log10(gap) * 6 + (low.facilityCat !== high.facilityCat ? 10 : 0),
        });
      }
    }
  }
  console.log(`3/4 Built ${sameCityMedicarePaidCands.length} real CMS Same-City Medicare-Paid pairs.`);

  // =========================================================================
  // 4/4 Curate Exactly 95 Diverse, 100% Real-Money Scenarios
  // =========================================================================
  console.log('4/4 Curating 95 diverse, spoiler-free, zero-chargemaster scenarios...');
  const selected = [];
  const usedIds = new Set(RESERVED_IDS);
  const usedFeeKeys = new Set();
  const cityCount = new Map();
  const stateCount = new Map();
  const procCount = new Map();
  const npiCount = new Map();

  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const cnt = (m, k) => m.get(k) || 0;

  // --- ARCHETYPE 1: SAME INSURER (~10 scenarios) ---
  sameInsurerCands.sort((a, b) => b.score - a.score);
  let sameInsPicked = 0;
  for (const pass of [
    { maxNpi: 1, maxCity: 1, maxProc: 2 },
    { maxNpi: 1, maxCity: 2, maxProc: 3 },
    { maxNpi: 2, maxCity: 3, maxProc: 4 },
  ]) {
    if (sameInsPicked >= 10) break;
    for (const c of sameInsurerCands) {
      if (sameInsPicked >= 10) break;
      const { entry } = c;
      const feeKey = `sameins|${entry.cfg.code}|${c.lowPrice}|${c.highPrice}`;
      if (usedFeeKeys.has(feeKey)) continue;
      if (cnt(npiCount, entry.npi) >= pass.maxNpi) continue;
      if (cnt(cityCount, entry.cityState) >= pass.maxCity) continue;
      if (cnt(procCount, entry.cfg.procedure) >= pass.maxProc) continue;

      const idBase = slugify(`mrf-insurer-${entry.city}-${entry.state}-${entry.cfg.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.lowPrice;
      const targetPrice = c.highPrice;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const facRef = withArticle(entry.facilityCat.toLowerCase());

      const prices = [
        {
          label: c.lowLabel,
          sublabel: 'Negotiated plan rate',
          amount: anchorPrice,
          role: 'benchmark',
        },
      ];
      if (
        c.midPlan &&
        c.midPlan[0] !== c.lowLabel &&
        c.midPlan[0] !== c.highLabel &&
        c.midPlan[1] > anchorPrice + 30 &&
        c.midPlan[1] < targetPrice - 30
      ) {
        prices.push({
          label: c.midPlan[0],
          sublabel: 'Same insurer, alternate plan',
          amount: c.midPlan[1],
          role: 'insurer',
        });
      }
      prices.push({
        label: c.highLabel,
        sublabel: 'Same insurer, same facility',
        amount: targetPrice,
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: entry.facilityCat,
        city: entry.cityState,
        procedure: entry.cfg.procedure,
        billingCode: entry.cfg.billingCode,
        category: entry.cfg.category,
        neutralCategory: entry.cfg.neutralCategory,
        anomalyTag: 'Same Insurer',
        headlineStat: `${ratioStr}× spread inside ${c.family}`,
        summary: `At ${facRef} in ${entry.cityState}, ${c.lowLabel} pays ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(entry.cfg.procedure))} (${entry.cfg.billingCode}) while ${c.highLabel} pays ${fmtUSD(targetPrice)}.`,
        promptTitle: `Two ${c.family} Plans for ${withArticle(entry.cfg.shortName)} in ${entry.city}`,
        promptQuestion: `At ${facRef} in ${entry.cityState}, ${c.lowLabel} pays a negotiated rate of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(entry.cfg.procedure))} (${entry.cfg.billingCode}). What does ${c.highLabel} pay for the exact same service at the same facility?`,
        revealTitle: `${c.family} Pays ${ratioStr}× More on Its Own Other Plan`,
        anchorLabel: c.lowLabel,
        anchorPrice,
        targetLabel: c.highLabel,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `Same facility in ${entry.cityState}, same insurer (${c.family}) — yet ${c.highLabel} pays ${fmtUSD(targetPrice)} versus ${fmtUSD(anchorPrice)} for ${c.lowLabel}, a ${gapStr} (${ratioStr}×) gap.`,
        source: {
          publication: 'CMS Hospital Price Transparency (via DoltHub MRF)',
          title: `${entry.facilityCat} — CMS Hospital Price Transparency MRF Filing`,
          year: entry.publishYear,
          note: `Hospital MRF negotiated plan rates for ${entry.cfg.billingCode} in ${entry.cityState}, archived in DoltHub's public database; facility anonymized by type.`,
          url: DOLTHUB_URL,
        },
      };

      validateRound(round);
      selected.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(npiCount, entry.npi);
      inc(cityCount, entry.cityState);
      inc(stateCount, entry.state);
      inc(procCount, entry.cfg.procedure);
      sameInsPicked++;
    }
  }
  console.log(`  Picked ${sameInsPicked} Same-Insurer scenarios.`);

  // --- ARCHETYPE 2: CASH BEATS INSURANCE (~20 scenarios) ---
  cashCands.sort((a, b) => b.score - a.score);
  let cashPicked = 0;
  for (const pass of [
    { maxNpi: 1, maxCity: 1, maxState: 2, maxProc: 2 },
    { maxNpi: 1, maxCity: 2, maxState: 3, maxProc: 3 },
    { maxNpi: 2, maxCity: 3, maxState: 6, maxProc: 5 },
  ]) {
    if (cashPicked >= 20) break;
    for (const c of cashCands) {
      if (cashPicked >= 20) break;
      const { entry } = c;
      const feeKey = `cash|${entry.cfg.code}|${c.cashPrice}|${c.topPrice}`;
      if (usedFeeKeys.has(feeKey)) continue;
      if (cnt(npiCount, entry.npi) >= pass.maxNpi) continue;
      if (cnt(cityCount, entry.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, entry.state) >= pass.maxState) continue;
      if (cnt(procCount, entry.cfg.procedure) >= pass.maxProc) continue;

      const idBase = slugify(`mrf-cash-${entry.city}-${entry.state}-${entry.cfg.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.cashPrice;
      const targetPrice = c.topPrice;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const facRef = withArticle(entry.facilityCat.toLowerCase());

      const prices = [
        {
          label: 'Uninsured Cash Price',
          sublabel: 'Facility disclosed self-pay rate',
          amount: anchorPrice,
          role: 'cash',
        },
      ];
      if (c.midPayer && c.midPrice && c.midPrice > anchorPrice + 30 && c.midPrice < targetPrice - 30) {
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

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: entry.facilityCat,
        city: entry.cityState,
        procedure: entry.cfg.procedure,
        billingCode: entry.cfg.billingCode,
        category: entry.cfg.category,
        neutralCategory: entry.cfg.neutralCategory,
        anomalyTag: 'Cash Beats Insurance',
        headlineStat: `${ratioStr}× cash rate via ${c.topPayer}`,
        summary: `At ${facRef} in ${entry.cityState}, paying discounted cash for ${withArticle(formatProcInline(entry.cfg.procedure))} (${entry.cfg.billingCode}) costs ${fmtUSD(anchorPrice)} — while ${c.topPayer}'s negotiated rate is ${fmtUSD(targetPrice)}.`,
        promptTitle: `Cash vs. Insurance for ${withArticle(entry.cfg.shortName)} in ${entry.city}`,
        promptQuestion: `At ${facRef} in ${entry.cityState}, the discounted self-pay cash price for ${withArticle(formatProcInline(entry.cfg.procedure))} (${entry.cfg.billingCode}) is ${fmtUSD(anchorPrice)}. What is ${c.topPayer}'s negotiated in-network rate at the same facility?`,
        revealTitle: `${c.topPayer} Pays ${ratioStr}× the Cash Price`,
        anchorLabel: 'Uninsured Cash Price',
        anchorPrice,
        targetLabel: `${c.topPayer} In-Network`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `Paying cash (${fmtUSD(anchorPrice)}) at ${facRef} in ${entry.cityState} saves ${gapStr} compared to ${c.topPayer}'s negotiated rate (${fmtUSD(targetPrice)} — ${ratioStr}× higher) for ${entry.cfg.billingCode}.`,
        source: {
          publication: 'CMS Hospital Price Transparency (via DoltHub MRF)',
          title: `${entry.facilityCat} — CMS Hospital Price Transparency MRF Filing`,
          year: entry.publishYear,
          note: `Hospital MRF cash & commercial negotiated rates for ${entry.cfg.billingCode} in ${entry.cityState}, archived in DoltHub's public database; facility anonymized by type.`,
          url: DOLTHUB_URL,
        },
      };

      validateRound(round);
      selected.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(npiCount, entry.npi);
      inc(cityCount, entry.cityState);
      inc(stateCount, entry.state);
      inc(procCount, entry.cfg.procedure);
      cashPicked++;
    }
  }
  console.log(`  Picked ${cashPicked} Cash-Beats-Insurance scenarios.`);

  // --- ARCHETYPE 3: SAME BUILDING (~30 scenarios, Commercial Insurer A vs Commercial Insurer B) ---
  sameBuildingCands.sort((a, b) => b.score - a.score);
  let bldgPicked = 0;
  for (const pass of [
    { maxNpi: 1, maxCity: 1, maxState: 2, maxProc: 2 },
    { maxNpi: 1, maxCity: 2, maxState: 4, maxProc: 3 },
    { maxNpi: 2, maxCity: 3, maxState: 6, maxProc: 5 },
    { maxNpi: 3, maxCity: 5, maxState: 10, maxProc: 7 },
  ]) {
    if (bldgPicked >= 30) break;
    for (const c of sameBuildingCands) {
      if (bldgPicked >= 30) break;
      const { entry } = c;
      const feeKey = `bldg|${entry.cfg.code}|${c.lowPrice}|${c.highPrice}`;
      if (usedFeeKeys.has(feeKey)) continue;
      if (cnt(npiCount, entry.npi) >= pass.maxNpi) continue;
      if (cnt(cityCount, entry.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, entry.state) >= pass.maxState) continue;
      if (cnt(procCount, entry.cfg.procedure) >= pass.maxProc) continue;

      const idBase = slugify(`mrf-bldg-${entry.city}-${entry.state}-${entry.cfg.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.lowPrice;
      const targetPrice = c.highPrice;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const facRef = withArticle(entry.facilityCat.toLowerCase());

      const prices = [
        {
          label: `${c.lowPayer} Negotiated`,
          sublabel: 'Commercial in-network rate',
          amount: anchorPrice,
          role: 'benchmark',
        },
      ];
      if (c.midPayer && c.midPrice && c.midPrice > anchorPrice + 30 && c.midPrice < targetPrice - 30) {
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
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: entry.facilityCat,
        city: entry.cityState,
        procedure: entry.cfg.procedure,
        billingCode: entry.cfg.billingCode,
        category: entry.cfg.category,
        neutralCategory: entry.cfg.neutralCategory,
        anomalyTag: 'Same Building',
        headlineStat: `${ratioStr}× spread between commercial insurers`,
        summary: `Inside ${facRef} in ${entry.cityState}, ${c.lowPayer} pays a negotiated rate of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(entry.cfg.procedure))} (${entry.cfg.billingCode}) while ${c.highPayer} pays ${fmtUSD(targetPrice)}.`,
        promptTitle: `${entry.facilityCat} in ${entry.city}: ${entry.cfg.shortName}`,
        promptQuestion: `At ${facRef} in ${entry.cityState}, ${c.lowPayer}'s negotiated rate for ${withArticle(formatProcInline(entry.cfg.procedure))} (${entry.cfg.billingCode}) is ${fmtUSD(anchorPrice)}. What is ${c.highPayer}'s negotiated rate for the exact same procedure in the same building?`,
        revealTitle: `${c.highPayer} Pays ${ratioStr}× ${c.lowPayer} Inside One Facility`,
        anchorLabel: `${c.lowPayer} In-Network`,
        anchorPrice,
        targetLabel: `${c.highPayer} In-Network`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `Inside ${facRef} in ${entry.cityState}, ${c.highPayer} pays ${fmtUSD(targetPrice)} versus ${fmtUSD(anchorPrice)} for ${c.lowPayer} — a ${gapStr} (${ratioStr}×) gap for the exact same ${entry.cfg.billingCode}.`,
        source: {
          publication: 'CMS Hospital Price Transparency (via DoltHub MRF)',
          title: `${entry.facilityCat} — CMS Hospital Price Transparency MRF Filing`,
          year: entry.publishYear,
          note: `Hospital MRF commercial negotiated rates for ${entry.cfg.billingCode} in ${entry.cityState}, archived in DoltHub's public database; facility anonymized by type.`,
          url: DOLTHUB_URL,
        },
      };

      validateRound(round);
      selected.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(npiCount, entry.npi);
      inc(cityCount, entry.cityState);
      inc(stateCount, entry.state);
      inc(procCount, entry.cfg.procedure);
      bldgPicked++;
    }
  }
  console.log(`  Picked ${bldgPicked} Same-Building commercial scenarios.`);

  // --- ARCHETYPE 4: MEDICARE MARKUP (~20 scenarios: Real CMS Medicare Allowed/Paid vs Real Commercial Insurer Negotiated Rate!) ---
  medicareMarkupCands.sort((a, b) => b.score - a.score);
  let mdcrPicked = 0;
  for (const pass of [
    { maxNpi: 1, maxCity: 1, maxState: 2, maxProc: 2 },
    { maxNpi: 1, maxCity: 2, maxState: 4, maxProc: 3 },
    { maxNpi: 2, maxCity: 3, maxState: 7, maxProc: 5 },
    { maxNpi: 3, maxCity: 5, maxState: 12, maxProc: 7 },
  ]) {
    if (mdcrPicked >= 20) break;
    for (const c of medicareMarkupCands) {
      if (mdcrPicked >= 20) break;
      const { entry } = c;
      const feeKey = `mdcr|${entry.cfg.code}|${c.mdcrAmt}|${c.topPrice}`;
      if (usedFeeKeys.has(feeKey)) continue;
      if (cnt(npiCount, entry.npi) >= pass.maxNpi) continue;
      if (cnt(cityCount, entry.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, entry.state) >= pass.maxState) continue;
      if (cnt(procCount, entry.cfg.procedure) >= pass.maxProc) continue;

      const idBase = slugify(`mrf-medicare-${entry.city}-${entry.state}-${entry.cfg.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.mdcrAmt;
      const targetPrice = c.topPrice;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const facRef = withArticle(entry.facilityCat.toLowerCase());

      const prices = [
        {
          label: 'Medicare Allowed Rate',
          sublabel: c.mdcrDesc,
          amount: anchorPrice,
          role: 'benchmark',
        },
      ];
      if (c.midPayer && c.midPrice && c.midPrice > anchorPrice + 50 && c.midPrice < targetPrice - 50) {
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

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: entry.facilityCat,
        city: entry.cityState,
        procedure: entry.cfg.procedure,
        billingCode: entry.cfg.billingCode,
        category: entry.cfg.category,
        neutralCategory: entry.cfg.neutralCategory,
        anomalyTag: 'Medicare Markup',
        headlineStat: `${ratioStr}× Medicare via ${c.topPayer}`,
        summary: `In ${entry.cityState}, Medicare pays ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(entry.cfg.procedure))} (${entry.cfg.billingCode}) while ${c.topPayer}'s negotiated rate at ${facRef} is ${fmtUSD(targetPrice)}.`,
        promptTitle: `Medicare vs. ${c.topPayer} for ${withArticle(entry.cfg.shortName)} in ${entry.city}`,
        promptQuestion: `In ${entry.state}, Medicare's allowed payment for ${withArticle(formatProcInline(entry.cfg.procedure))} (${entry.cfg.billingCode}) is ${fmtUSD(anchorPrice)}. What is ${c.topPayer}'s negotiated in-network rate for the same care at ${facRef} in ${entry.city}?`,
        revealTitle: `${c.topPayer} Pays ${ratioStr}× What Medicare Pays`,
        anchorLabel: 'Medicare Allowed Rate',
        anchorPrice,
        targetLabel: `${c.topPayer} In-Network`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `${c.topPayer}'s negotiated rate (${fmtUSD(targetPrice)}) at ${facRef} in ${entry.cityState} is ${ratioStr}× (${gapStr} above) Medicare's ${fmtUSD(anchorPrice)} payment for ${entry.cfg.billingCode}.`,
        source: {
          publication: 'CMS Medicare (CY 2024) & Hospital Price Transparency MRF',
          title: `CMS Medicare Allowed Benchmark (CY 2024) vs. ${entry.facilityCat} MRF Rate`,
          year: '2024',
          note: `Compares official CY 2024 CMS Medicare payment benchmark (${entry.state}) with negotiated commercial MRF rate in ${entry.cityState} for ${entry.cfg.billingCode}; facility anonymized by type.`,
          url: entry.cfg.medicareRefType === 'ipps' ? CMS_INPATIENT_URL : CMS_OUTPATIENT_URL,
        },
      };

      validateRound(round);
      selected.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(npiCount, entry.npi);
      inc(cityCount, entry.cityState);
      inc(stateCount, entry.state);
      inc(procCount, entry.cfg.procedure);
      mdcrPicked++;
    }
  }
  console.log(`  Picked ${mdcrPicked} Medicare-vs-Commercial scenarios.`);

  // --- ARCHETYPE 5: SAME CITY (Fill to exactly 95 — Commercial MRF pairs first, then CY 2024 CMS Medicare Total Paid pairs!) ---
  const TARGET_TOTAL = 95;
  const sameCityNeeded = TARGET_TOTAL - selected.length;
  let sameCityPicked = 0;

  sameCityMrfCands.sort((a, b) => b.score - a.score);
  for (const pass of [
    { maxCity: 1, maxState: 3, maxProc: 3 },
    { maxCity: 2, maxState: 5, maxProc: 5 },
  ]) {
    if (sameCityPicked >= Math.min(8, sameCityNeeded)) break;
    for (const c of sameCityMrfCands) {
      if (sameCityPicked >= Math.min(8, sameCityNeeded)) break;
      const feeKey = `citymrf|${c.cfg.code}|${c.lowH.lowPrice}|${c.highH.highPrice}`;
      if (usedFeeKeys.has(feeKey)) continue;
      if (cnt(cityCount, c.cityState) >= pass.maxCity + 1) continue;
      if (cnt(procCount, c.cfg.procedure) >= pass.maxProc + 2) continue;

      const idBase = slugify(`mrf-city-${c.city}-${c.state}-${c.cfg.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const { lowLabel, highLabel, sameCategory, lowPromptRef, highPromptRef } = pairFacilityLabels(
        c.lowH.entry.facilityCat,
        c.highH.entry.facilityCat
      );
      const anchorPrice = c.lowH.lowPrice;
      const targetPrice = c.highH.highPrice;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [
        {
          label: `${lowLabel} (${c.lowH.lowPayer})`,
          sublabel: `Commercial negotiated rate in ${c.city}`,
          amount: anchorPrice,
          role: 'benchmark',
        },
        {
          label: `${highLabel} (${c.highH.highPayer})`,
          sublabel: `Commercial negotiated rate in ${c.city}`,
          amount: targetPrice,
          role: 'insurer',
        },
      ];
      prices.sort((a, b) => a.amount - b.amount);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: sameCategory ? `${lowLabel} vs. ${highLabel}` : `${highLabel} vs. ${lowLabel}`,
        city: c.cityState,
        procedure: c.cfg.procedure,
        billingCode: c.cfg.billingCode,
        category: c.cfg.category,
        neutralCategory: c.cfg.neutralCategory,
        anomalyTag: 'Same City',
        headlineStat: `${ratioStr}× commercial rate gap across ${c.city}`,
        summary: `In ${c.cityState}, ${c.lowH.lowPayer} pays ${fmtUSD(anchorPrice)} at ${lowPromptRef} for ${withArticle(formatProcInline(c.cfg.procedure))} (${c.cfg.billingCode}) while ${c.highH.highPayer} pays ${fmtUSD(targetPrice)} across town at ${highPromptRef}.`,
        promptTitle: `Two ${c.city} Hospitals, One ${c.cfg.shortName}`,
        promptQuestion: `In ${c.cityState}, ${c.lowH.lowPayer}'s negotiated rate for ${withArticle(formatProcInline(c.cfg.procedure))} (${c.cfg.billingCode}) at ${lowPromptRef} is ${fmtUSD(anchorPrice)}. What is ${c.highH.highPayer}'s negotiated rate across town at ${highPromptRef}?`,
        revealTitle: `${ratioStr}× Across ${c.city} (${gapStr} Commercial Gap)`,
        anchorLabel: `${lowLabel} (${c.lowH.lowPayer})`,
        anchorPrice,
        targetLabel: `${highLabel} (${c.highH.highPayer})`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `Across town in ${c.cityState}, negotiated commercial rates for ${c.cfg.billingCode} jump from ${fmtUSD(anchorPrice)} (${c.lowH.lowPayer} at ${lowPromptRef}) to ${fmtUSD(targetPrice)} (${c.highH.highPayer} at ${highPromptRef}) — a ${gapStr} (${ratioStr}×) spread.`,
        source: {
          publication: 'CMS Hospital Price Transparency (via DoltHub MRF)',
          title: `Same-City Commercial Negotiated Rate Disclosures (${c.cityState})`,
          year: c.highH.entry.publishYear,
          note: `Hospital MRF commercial negotiated rates comparing two facilities in ${c.cityState} for ${c.cfg.billingCode}; facilities anonymized by type.`,
          url: DOLTHUB_URL,
        },
      };

      validateRound(round);
      selected.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, c.cityState);
      inc(stateCount, c.state);
      inc(procCount, c.cfg.procedure);
      sameCityPicked++;
    }
  }

  // Fill remaining Same-City slots with CY 2024 CMS Medicare Total Paid (Avg_Tot_Pymt_Amt ONLY!)
  sameCityMedicarePaidCands.sort((a, b) => b.score - a.score);
  for (const pass of [
    { maxCity: 1, maxState: 2, maxProc: 2 },
    { maxCity: 1, maxState: 3, maxProc: 3 },
    { maxCity: 2, maxState: 5, maxProc: 5 },
  ]) {
    if (selected.length >= TARGET_TOTAL) break;
    for (const c of sameCityMedicarePaidCands) {
      if (selected.length >= TARGET_TOTAL) break;
      const feeKey = `citypaid|${c.drgCode}|${c.low.totalPaid}|${c.high.totalPaid}`;
      if (usedFeeKeys.has(feeKey)) continue;
      if (cnt(cityCount, c.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.state) >= pass.maxState + 2) continue;
      if (cnt(procCount, c.meta.procedure) >= pass.maxProc + 1) continue;

      const idBase = slugify(`cms-paid-city-${c.city}-${c.state}-${c.meta.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const { lowLabel, highLabel, sameCategory, lowPromptRef, highPromptRef } = pairFacilityLabels(
        c.low.facilityCat,
        c.high.facilityCat
      );
      const anchorPrice = c.low.totalPaid;
      const targetPrice = c.high.totalPaid;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [];
      if (c.low.mdcrPaid < anchorPrice - 400) {
        prices.push({
          label: `${lowLabel} (Medicare Share)`,
          sublabel: `CMS Part A paid excl. patient copay`,
          amount: c.low.mdcrPaid,
          role: 'benchmark',
        });
      }
      prices.push({
        label: `${lowLabel} (Total Paid)`,
        sublabel: `CY 2024 Medicare + copay total paid in ${c.city}`,
        amount: anchorPrice,
        role: 'benchmark',
      });
      prices.push({
        label: `${highLabel} (Total Paid)`,
        sublabel: `CY 2024 Medicare + copay total paid in ${c.city}`,
        amount: targetPrice,
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: sameCategory ? `${lowLabel} vs. ${highLabel}` : `${highLabel} vs. ${lowLabel}`,
        city: c.cityState,
        procedure: c.meta.procedure,
        billingCode: `DRG ${c.drgCode}`,
        category: c.meta.category,
        neutralCategory: c.meta.neutralCategory,
        anomalyTag: 'Same City',
        headlineStat: `${ratioStr}× Medicare paid gap across ${c.city}`,
        summary: `Even under Medicare's regulated rates in ${c.cityState}, total payments for ${withArticle(formatProcInline(c.meta.procedure))} (DRG ${c.drgCode}) average ${fmtUSD(anchorPrice)} at ${lowPromptRef} versus ${fmtUSD(targetPrice)} at ${highPromptRef}.`,
        promptTitle: `Two ${c.city} Hospitals, One ${c.meta.shortName}`,
        promptQuestion: `In ${c.cityState}, Medicare's average total payment (including patient cost-sharing) for ${withArticle(formatProcInline(c.meta.procedure))} (DRG ${c.drgCode}) at ${lowPromptRef} is ${fmtUSD(anchorPrice)}. What is the average total Medicare payment across town at ${highPromptRef}?`,
        revealTitle: `Medicare Pays ${ratioStr}× More Across ${c.city} (${gapStr} Gap)`,
        anchorLabel: `${lowLabel} (Medicare Total Paid)`,
        anchorPrice,
        targetLabel: `${highLabel} (Medicare Total Paid)`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `Even Medicare's actual total payments in ${c.cityState} jump from ${fmtUSD(anchorPrice)} at ${lowPromptRef} to ${fmtUSD(targetPrice)} at ${highPromptRef} — ${ratioStr}× (${gapStr} more) for DRG ${c.drgCode}.`,
        source: {
          publication: 'CMS — Centers for Medicare & Medicaid Services',
          title: 'Medicare Inpatient Hospitals — by Provider and Service (CY 2024)',
          year: '2024',
          note: `Official CY 2024 CMS IPPS actual total payment data (Avg_Tot_Pymt_Amt) comparing two facilities in ${c.cityState} for DRG ${c.drgCode}; facilities anonymized by type.`,
          url: CMS_INPATIENT_URL,
        },
      };

      validateRound(round);
      selected.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, c.cityState);
      inc(stateCount, c.state);
      inc(procCount, c.meta.procedure);
      sameCityPicked++;
    }
  }
  console.log(`  Picked ${sameCityPicked} Same-City real-money scenarios.`);

  // Assign sequential roundNumbers starting at 9 (after 8 flagship rounds)
  selected.forEach((r, idx) => {
    r.roundNumber = idx + 9;
    validateRound(r);
  });

  const uniqueCities = new Set(selected.map((r) => r.city));
  const uniqueStates = new Set(selected.map((r) => r.city.split(', ')[1]));
  const uniqueProcs = new Set(selected.map((r) => r.procedure));
  const tagCounts = {};
  const catCounts = {};
  for (const r of selected) {
    tagCounts[r.anomalyTag] = (tagCounts[r.anomalyTag] || 0) + 1;
    catCounts[r.neutralCategory] = (catCounts[r.neutralCategory] || 0) + 1;
  }

  const tsContent = `// AUTO-GENERATED by scripts/fetch_cms_cases.mjs from live official public APIs:
//   - CMS Hospital Price Transparency MRF filings (via DoltHub public archive)
//   - CMS Medicare Inpatient, Outpatient & Physician Public Data (CY 2024 — actual paid/allowed rates ONLY)
//   ZERO chargemaster, gross, billed, or list charges anywhere.
//   All facilities are strictly anonymized by facility category.
//
// Generated: ${new Date().toISOString()}
// Total verified real-money scenarios: ${selected.length}
// Cities: ${uniqueCities.size} | States: ${uniqueStates.size} | Procedures: ${uniqueProcs.size}

import type { GameRound } from './cases';

export const GENERATED_ROUNDS: GameRound[] = ${JSON.stringify(selected, null, 2)};
`;

  await fs.writeFile(OUTPUT_PATH, tsContent, 'utf8');
  console.log('\n=== REAL-MONEY GENERATION COMPLETE ===');
  console.log(`Written: ${OUTPUT_PATH}`);
  console.log(`Total scenarios: ${selected.length}`);
  console.log(`Unique cities: ${uniqueCities.size} | Unique states: ${uniqueStates.size} | Unique procedures: ${uniqueProcs.size}`);
  console.log('By anomalyTag:', tagCounts);
  console.log('By neutralCategory:', catCounts);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
