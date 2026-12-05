#!/usr/bin/env node
/**
 * Fetches 100% REAL, publicly auditable U.S. Site-of-Service pricing data from:
 *   1. CMS Medicare Physician & Other Practitioners — by Provider and Service (CY 2024 latest)
 *      - Ambulatory Surgical Centers (ASCs)
 *      - Independent Diagnostic Testing Facilities (IDTFs / Independent Imaging Centers)
 *      - Independent Private Practices (Place_Of_Srvc = 'O')
 *   2. CMS Medicare Outpatient Hospitals — by Provider and Service (CY 2024 latest, OPPS)
 *   3. CMS Hospital Price Transparency MRF filings (via DoltHub public archive)
 *
 * Curates 50 diverse, verified, strictly anonymized, spoiler-free Site-of-Service
 * GameRound scenarios and writes src/data/siteOfServiceCases.ts:
 *   - 20 Physician-Owned ASC vs. Hospital Outpatient Dept.
 *   - 15 Independent Imaging Center vs. Hospital Outpatient Dept.
 *   - 15 Independent Private Practice vs. Hospital Outpatient Dept.
 *
 * Every dollar figure comes verbatim (rounded to whole dollars) from live official
 * public API responses — zero fabricated numbers, zero hospital/doctor/clinic names.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'src', 'data', 'siteOfServiceCases.ts');

// Official CY 2024 "latest" CMS Data API endpoints (verified via https://data.cms.gov/data.json)
const CMS_PHYS_API =
  'https://data.cms.gov/data-api/v1/dataset/92396110-2aed-4d63-a6a2-5d6207d46a29/data';
const CMS_PHYS_URL =
  'https://data.cms.gov/provider-summary-by-type-of-service/medicare-physician-other-practitioners/medicare-physician-other-practitioners-by-provider-and-service';

const CMS_OUTPATIENT_API =
  'https://data.cms.gov/data-api/v1/dataset/ccbc9a44-40d4-46b4-a709-5caa59212e50/data';
const CMS_OUTPATIENT_URL =
  'https://data.cms.gov/provider-summary-by-type-of-service/medicare-outpatient-hospitals/medicare-outpatient-hospitals-by-provider-and-service';

const DOLTHUB_API =
  'https://www.dolthub.com/api/v1alpha1/dolthub/hospital-price-transparency/master';
const DOLTHUB_URL =
  'https://www.dolthub.com/repositories/dolthub/hospital-price-transparency';

// =========================================================================
// 1. ASC <-> HOPD 1-to-1 Clinical Procedure Mappings (CY 2024 CMS)
// =========================================================================
const ASC_HOPD_PAIRS = [
  {
    cpt: '66984',
    apc: '5491',
    procedure: 'Cataract Eye Surgery',
    shortName: 'Cataract Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minAscAllowed: 900,
  },
  {
    cpt: '45380',
    apc: '5313',
    procedure: 'Colonoscopy with Biopsy',
    shortName: 'Colonoscopy w/ Biopsy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    minAscAllowed: 450,
  },
  {
    cpt: '45385',
    apc: '5313',
    procedure: 'Colonoscopy with Polyp Removal',
    shortName: 'Colonoscopy Polyp Removal',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    minAscAllowed: 500,
  },
  {
    cpt: '43239',
    apc: '5302',
    procedure: 'Upper GI Endoscopy with Biopsy',
    shortName: 'Upper GI Endoscopy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    minAscAllowed: 400,
  },
  {
    cpt: '29881',
    apc: '5113',
    procedure: 'Knee Arthroscopy (Meniscus Surgery)',
    shortName: 'Knee Arthroscopy',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minAscAllowed: 1100,
  },
  {
    cpt: '29827',
    apc: '5114',
    procedure: 'Arthroscopic Rotator Cuff Repair',
    shortName: 'Rotator Cuff Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minAscAllowed: 2000,
  },
  {
    cpt: '47562',
    apc: '5361',
    procedure: 'Laparoscopic Gallbladder Removal',
    shortName: 'Gallbladder Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minAscAllowed: 1600,
  },
  {
    cpt: '52356',
    apc: '5375',
    procedure: 'Kidney Stone Lithotripsy',
    shortName: 'Kidney Stone Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minAscAllowed: 1800,
  },
  {
    cpt: '49505',
    apc: '5341',
    procedure: 'Inguinal Hernia Repair',
    shortName: 'Hernia Repair',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minAscAllowed: 1100,
  },
  {
    cpt: '64721',
    apc: '5431',
    procedure: 'Carpal Tunnel Release Surgery',
    shortName: 'Carpal Tunnel Surgery',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minAscAllowed: 700,
  },
  {
    cpt: '19301',
    apc: '5092',
    procedure: 'Outpatient Breast Lumpectomy',
    shortName: 'Breast Lumpectomy',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    minAscAllowed: 700,
  },
];

// =========================================================================
// 2. Independent Imaging Center (IDTF) <-> Hospital Outpatient MRF (Exact CPT)
// =========================================================================
const IMAGING_CPTS = [
  {
    cpt: '70553',
    procedure: 'Brain MRI (With & Without Contrast)',
    shortName: 'Brain MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minIdtfAllowed: 220,
    minIdtfCharge: 450,
    maxIdtfCharge: 3500,
    minHospRate: 1400,
    maxHospRate: 15000,
  },
  {
    cpt: '73721',
    procedure: 'Knee MRI Scan',
    shortName: 'Knee MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minIdtfAllowed: 150,
    minIdtfCharge: 350,
    maxIdtfCharge: 2600,
    minHospRate: 1000,
    maxHospRate: 11000,
  },
  {
    cpt: '72148',
    procedure: 'Lower Back (Lumbar) MRI',
    shortName: 'Lumbar Spine MRI',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minIdtfAllowed: 150,
    minIdtfCharge: 350,
    maxIdtfCharge: 2600,
    minHospRate: 1000,
    maxHospRate: 11000,
  },
  {
    cpt: '74177',
    procedure: 'Abdomen & Pelvis CT Scan',
    shortName: 'Abdominal CT Scan',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minIdtfAllowed: 180,
    minIdtfCharge: 400,
    maxIdtfCharge: 3200,
    minHospRate: 1200,
    maxHospRate: 13000,
  },
  {
    cpt: '70450',
    procedure: 'Head CT Scan',
    shortName: 'Head CT Scan',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minIdtfAllowed: 80,
    minIdtfCharge: 220,
    maxIdtfCharge: 1800,
    minHospRate: 700,
    maxHospRate: 9000,
  },
  {
    cpt: '71260',
    procedure: 'Chest CT Scan (With Contrast)',
    shortName: 'Chest CT Scan',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minIdtfAllowed: 120,
    minIdtfCharge: 300,
    maxIdtfCharge: 2500,
    minHospRate: 900,
    maxHospRate: 10000,
  },
  {
    cpt: '77067',
    procedure: 'Screening Mammogram',
    shortName: 'Screening Mammogram',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minIdtfAllowed: 85,
    minIdtfCharge: 160,
    maxIdtfCharge: 850,
    minHospRate: 450,
    maxHospRate: 3000,
  },
  {
    cpt: '76700',
    procedure: 'Complete Abdominal Ultrasound',
    shortName: 'Abdominal Ultrasound',
    category: 'imaging',
    neutralCategory: 'Outpatient Imaging',
    minIdtfAllowed: 85,
    minIdtfCharge: 200,
    maxIdtfCharge: 1200,
    minHospRate: 600,
    maxHospRate: 6000,
  },
];

// =========================================================================
// 3. Independent Private Practice (Place=O) <-> Hospital Outpatient Dept.
// =========================================================================
const OFFICE_HOPD_PAIRS = [
  {
    mode: 'mrf',
    cpt: '93306',
    procedure: 'Complete Echocardiogram (Heart Ultrasound)',
    shortName: 'Echocardiogram',
    category: 'imaging',
    neutralCategory: 'Cardiac Care',
    allowedSpecialties: ['Cardiology', 'Interventional Cardiology', 'Internal Medicine'],
    practiceLabel: 'Independent Cardiology Practice',
    minOfficeAllowed: 140,
    minOfficeCharge: 300,
    maxOfficeCharge: 1800,
    minHospRate: 1000,
    maxHospRate: 10000,
  },
  {
    mode: 'mrf',
    cpt: '45378',
    procedure: 'Diagnostic Colonoscopy',
    shortName: 'Diagnostic Colonoscopy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    allowedSpecialties: ['Gastroenterology', 'Colorectal Surgery (Proctology)', 'General Surgery'],
    practiceLabel: 'Independent Gastroenterology Practice',
    minOfficeAllowed: 250,
    minOfficeCharge: 550,
    maxOfficeCharge: 2600,
    minHospRate: 1500,
    maxHospRate: 14000,
  },
  {
    mode: 'opps',
    cpt: '43239',
    apc: '5302',
    procedure: 'Upper GI Endoscopy with Biopsy',
    shortName: 'Upper GI Endoscopy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    allowedSpecialties: ['Gastroenterology', 'General Surgery'],
    practiceLabel: 'Independent Gastroenterology Practice',
    minOfficeAllowed: 220,
    minOfficeCharge: 600,
    maxOfficeCharge: 3200,
  },
  {
    mode: 'opps',
    cpt: '52000',
    apc: '5372',
    procedure: 'Diagnostic Bladder Cystoscopy',
    shortName: 'Bladder Cystoscopy',
    category: 'outpatient',
    neutralCategory: 'Diagnostic & Lab',
    allowedSpecialties: ['Urology'],
    practiceLabel: 'Independent Urology Practice',
    minOfficeAllowed: 160,
    minOfficeCharge: 320,
    maxOfficeCharge: 1600,
  },
  {
    mode: 'opps',
    cpt: '11406',
    apc: '5072',
    procedure: 'Benign Skin Lesion Excision',
    shortName: 'Lesion Excision',
    category: 'surgery',
    neutralCategory: 'Surgical Care',
    allowedSpecialties: ['Dermatology', 'General Surgery', 'Plastic and Reconstructive Surgery'],
    practiceLabel: 'Independent Dermatology Practice',
    minOfficeAllowed: 130,
    minOfficeCharge: 300,
    maxOfficeCharge: 1800,
  },
  {
    mode: 'opps',
    cpt: '19083',
    apc: '5072',
    procedure: 'Ultrasound-Guided Breast Biopsy',
    shortName: 'Breast Biopsy',
    category: 'lab',
    neutralCategory: 'Diagnostic & Lab',
    allowedSpecialties: ['Diagnostic Radiology', 'General Surgery', 'Interventional Radiology'],
    practiceLabel: 'Independent Private Practice',
    minOfficeAllowed: 400,
    minOfficeCharge: 850,
    maxOfficeCharge: 3600,
  },
  {
    mode: 'mrf',
    cpt: '99214',
    procedure: 'Established Specialist Clinic Visit (Level 4)',
    shortName: 'Specialist Clinic Visit',
    category: 'outpatient',
    neutralCategory: 'Emergency & Inpatient',
    allowedSpecialties: ['Internal Medicine', 'Family Practice', 'Cardiology', 'Endocrinology', 'Neurology'],
    practiceLabel: 'Independent Private Practice',
    minOfficeAllowed: 105,
    minOfficeCharge: 180,
    maxOfficeCharge: 550,
    minHospRate: 450,
    maxHospRate: 3500,
  },
];

// =========================================================================
// Helpers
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
    .replace(/\basc\b/g, 'ASC')
    .replace(/\bc-section\b/g, 'C-section');
}

function withArticle(phrase) {
  const trimmed = phrase.trim();
  if (/^(urolog|urinar|united|univ)/i.test(trimmed)) return `a ${trimmed}`;
  if (/^([aeiou]|mri\b|er\b|asc\b)/i.test(trimmed)) return `an ${trimmed}`;
  return `a ${trimmed}`;
}

function cleanPayerName(raw) {
  if (!raw) return null;
  const s = String(raw).trim().replace(/\s+/g, ' ');
  if (/\bAETNA\b/i.test(s)) return 'Aetna';
  if (/\bCIGNA\b/i.test(s)) return 'Cigna';
  if (/\bHUMANA\b/i.test(s)) return 'Humana';
  if (/\b(UHC|UNITED\s*HEALTH|UNITEDHEALTHCARE)\b/i.test(s)) return 'UnitedHealthcare';
  if (/\b(BCBS|BLUE\s*CROSS|ANTHEM)\b/i.test(s)) return 'Blue Cross Blue Shield';
  if (/\bMULTIPLAN\b/i.test(s)) return 'MultiPlan';
  if (/\bFIRST\s*HEALTH\b/i.test(s)) return 'First Health';
  if (/\bMOLINA\b/i.test(s)) return 'Molina Healthcare';
  if (/\bTRICARE\b/i.test(s)) return 'TRICARE';
  return null;
}

function classifyHospitalOutpatient(rawName) {
  const s = String(rawName || '').trim();
  if (
    /\b(university|univ\b|nyu|langone|upmc|montefiore|cedars-sinai|froedtert|northwestern|jefferson|mcg\b|unm\b|ou health|stanford|johns hopkins|mayo clinic|brigham|mass general|ucsf|ucla|mount sinai|cleveland clinic|rwj|robert wood johnson|temple\b|shands|barnes-jewish|vanderbilt|emory|duke\b|yale\b)\b/i.test(
      s
    )
  ) {
    return 'Academic Medical Center Outpatient';
  }
  if (
    /\b(hca\b|medical city|tristar|lewisgale|henrico doctors|merit health|lovelace|wesley medical|menorah medical|research medical|trident medical|portsmouth regional|eastern idaho|mountain view|timpanogos|alaska regional|flowers hospital|doctors hospital|grandview medical|henderson hospital|northern nevada|tenet|steward)\b/i.test(
      s
    )
  ) {
    return 'For-Profit Health System Outpatient';
  }
  if (
    /\b(abbott|sutter|swedish medical|kettering|northern light|charleston area|queen'?s medical|tucson medical|hillcrest|wellstar|health system|intermountain|banner|atrium|northwell|ochsner|geisinger|aurora|advocate|corewell|sentara|novant|inova|piedmont|memorial hermann|sharp\b|scripps|baptist|providence|ascension|mercy|christus|commonspirit)\b/i.test(
      s
    )
  ) {
    return 'Large Health System Outpatient';
  }
  return 'Hospital Outpatient Dept.';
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
  const headroomFactor = 1.3 + ((h % 48) / 100);
  const floorFactor = 0.4 + (((h >> 4) % 25) / 100);

  let sliderMin = Math.floor((minVal * floorFactor) / step) * step;
  if (sliderMin < step) sliderMin = Math.max(10, Math.floor((minVal * 0.5) / step) * step);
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
      const res = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 700 * (i + 1)));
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

// =========================================================================
// Strict Anti-Spoiler + Anonymization Validator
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

const BANNED_NAME_PATTERNS = [
  /\bDr\.\s/i,
  /\b(M\.?D\.?|D\.?O\.?)\b/,
  /\b(Aurora St|Mass General|Massachusetts General|Sutter|California Pacific|CPMC|University of |Univ\.? of |Memorial Regional|HCA\b|Moffitt|Cedars-?Sinai|Mayo\b|Cleveland Clinic|Mount Sinai|NYU|Langone|Kaiser|Stanford Health|Johns Hopkins|Baptist Health|AdventHealth|Providence Health|Ascension|Baylor|Methodist Hospital|Mercy Hospital|Banner Health|Atrium Health|Intermountain|Northwell|Ochsner|Presbyterian|Montefiore|UCSF|UCLA|UPMC|St\.?\s+(Luke|Jude|Francis|Joseph'?s|Mary|Vincent|Mark|Clair|Dominic)|Sacred Heart|Samaritan|Grady Memorial|Parkland|Temple University|Brigham|Christus|TriStar|Bon Secours|Abbott Northwestern|Froedtert|Geisinger|Kettering Health|Wellstar|CCN\s+\d|NPI\s+\d)/i,
];

function validateRound(round) {
  const allFields = [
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

  for (const [field, val] of allFields) {
    for (const pat of BANNED_NAME_PATTERNS) {
      if (pat.test(val)) {
        throw new Error(`ANONYMIZATION LEAK in ${round.id}.${field}: matched ${pat} in "${val}"`);
      }
    }
  }

  const targetFmt = fmtUSD(round.targetPrice);
  const targetStr = String(round.targetPrice);
  for (const [field, val] of [
    ['promptTitle', round.promptTitle],
    ['promptQuestion', round.promptQuestion],
  ]) {
    if (val.includes(targetFmt) || (round.targetPrice >= 100 && val.includes(targetStr))) {
      throw new Error(`SPOILER in ${round.id}.${field}: contains target ${targetFmt}: "${val}"`);
    }
    if (field === 'promptTitle' && val.includes('$')) {
      throw new Error(`SPOILER in ${round.id}.promptTitle: contains $: "${val}"`);
    }
    for (const pat of FORBIDDEN_PROMPT_PATTERNS) {
      if (pat.test(val)) {
        throw new Error(`SPOILER in ${round.id}.${field}: matched ${pat}: "${val}"`);
      }
    }
  }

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
  for (let i = 1; i < amounts.length; i++) {
    if (amounts[i] < amounts[i - 1]) {
      throw new Error(`PRICES not sorted ascending in ${round.id}`);
    }
  }
  if (new Set(amounts).size !== amounts.length) {
    throw new Error(`DUPLICATE price amounts in ${round.id}`);
  }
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
// Main Fetch & Curate Pipeline
// =========================================================================
async function main() {
  // Fetch all needed CY 2024 CMS Outpatient Hospital (OPPS) APCs in parallel
  const uniqueApcs = [
    ...new Set([
      ...ASC_HOPD_PAIRS.map((p) => p.apc),
      ...OFFICE_HOPD_PAIRS.filter((p) => p.mode === 'opps').map((p) => p.apc),
    ]),
  ];
  console.log(`1/4 Fetching CY 2024 CMS Outpatient Hospital (OPPS) data for ${uniqueApcs.length} APCs...`);
  const oppsByApc = new Map();
  await mapConcurrent(uniqueApcs, 6, async (apc) => {
    const raw = await fetchJSON(`${CMS_OUTPATIENT_API}?filter[APC_Cd]=${apc}&size=2500`);
    const byCity = new Map();
    for (const r of Array.isArray(raw) ? raw : []) {
      const city = cleanCity(r.Rndrng_Prvdr_City);
      const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      if (!city || !/^[A-Z]{2}$/.test(state)) continue;
      const services = Number(r.CAPC_Srvcs);
      const charge = Math.round(Number(r.Avg_Tot_Sbmtd_Chrgs));
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      const paid = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
      if (services < 15 || allowed < 300 || charge <= allowed) continue;
      const key = `${city}, ${state}`;
      if (!byCity.has(key)) byCity.set(key, []);
      byCity.get(key).push({
        city,
        state,
        cityState: key,
        hopdLabel: classifyHospitalOutpatient(r.Rndrng_Prvdr_Org_Name),
        services,
        charge,
        allowed,
        paid,
      });
    }
    oppsByApc.set(apc, byCity);
    console.log(`  APC ${apc}: ${byCity.size} unique cities`);
  });

  // Fetch CY 2024 CMS ASC data in parallel & build same-city ASC vs. HOPD candidates
  console.log('2/4 Fetching CY 2024 CMS Ambulatory Surgical Center (ASC) data...');
  const ascAllowedCandidates = [];
  const ascBilledCandidates = [];

  await mapConcurrent(ASC_HOPD_PAIRS, 6, async (pair) => {
    const raw = await fetchJSON(
      `${CMS_PHYS_API}?filter[Rndrng_Prvdr_Type]=Ambulatory%20Surgical%20Center&filter[HCPCS_Cd]=${pair.cpt}&size=700`
    );
    const oppsMap = oppsByApc.get(pair.apc) || new Map();

    // Group ASCs by cityState and keep representative high-volume ASC
    const ascByCity = new Map();
    for (const r of Array.isArray(raw) ? raw : []) {
      const city = cleanCity(r.Rndrng_Prvdr_City);
      const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      if (!city || !/^[A-Z]{2}$/.test(state)) continue;
      const srvcs = Number(r.Tot_Srvcs);
      const charge = Math.round(Number(r.Avg_Sbmtd_Chrg));
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      const paid = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
      if (srvcs < 20 || allowed < pair.minAscAllowed || charge <= allowed) continue;
      const key = `${city}, ${state}`;
      const existing = ascByCity.get(key);
      if (!existing || srvcs > existing.srvcs) {
        ascByCity.set(key, { city, state, cityState: key, srvcs, charge, allowed, paid });
      }
    }

    let matchedCities = 0;
    for (const [cityState, asc] of ascByCity.entries()) {
      const hopds = oppsMap.get(cityState);
      if (!hopds || hopds.length === 0) continue;
      matchedCities++;

      // Pick representative high-volume HOPD for Medicare Allowed comparison
      const bestAllowedHopd = [...hopds].sort((a, b) => b.allowed - a.allowed)[0];
      const allowedRatio = bestAllowedHopd.allowed / asc.allowed;
      if (allowedRatio >= 1.7 && allowedRatio <= 4.2 && bestAllowedHopd.allowed - asc.allowed >= 550) {
        ascAllowedCandidates.push({
          pair,
          cityState,
          city: asc.city,
          state: asc.state,
          asc,
          hopd: bestAllowedHopd,
          ratio: allowedRatio,
          gap: bestAllowedHopd.allowed - asc.allowed,
          score: allowedRatio * 20 + Math.log10(asc.srvcs + bestAllowedHopd.services) * 5,
        });
      }

      // Pick dramatic high-charge HOPD for Billed Charge comparison
      const bestChargeHopd = [...hopds].sort((a, b) => b.charge - a.charge)[0];
      const chargeRatio = bestChargeHopd.charge / asc.charge;
      if (
        chargeRatio >= 2.8 &&
        chargeRatio <= 10.5 &&
        bestChargeHopd.charge - asc.charge >= 6000 &&
        asc.charge >= 1200 &&
        bestChargeHopd.charge <= 110000
      ) {
        ascBilledCandidates.push({
          pair,
          cityState,
          city: asc.city,
          state: asc.state,
          asc,
          hopd: bestChargeHopd,
          ratio: chargeRatio,
          gap: bestChargeHopd.charge - asc.charge,
          score: chargeRatio * 12 + Math.log10(bestChargeHopd.charge - asc.charge) * 6,
        });
      }
    }
    console.log(
      `  ASC CPT ${pair.cpt} <-> APC ${pair.apc} (${pair.shortName}): ${ascByCity.size} ASC cities -> ${matchedCities} exact same-city matches`
    );
  });

  // Fetch CY 2024 CMS IDTF (Independent Imaging Center) + DoltHub Hospital MRF in parallel
  console.log('3/4 Fetching CY 2024 CMS IDTF (Independent Imaging) + Hospital MRF data...');
  const imagingCandidates = [];

  await mapConcurrent(IMAGING_CPTS, 4, async (img) => {
    const idtfRaw = await fetchJSON(
      `${CMS_PHYS_API}?filter[Rndrng_Prvdr_Type]=Independent%20Diagnostic%20Testing%20Facility%20(IDTF)&filter[HCPCS_Cd]=${img.cpt}&size=700`
    );
    const idtfByCity = new Map();
    const idtfByState = new Map();
    for (const r of Array.isArray(idtfRaw) ? idtfRaw : []) {
      const city = cleanCity(r.Rndrng_Prvdr_City);
      const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      if (!city || !/^[A-Z]{2}$/.test(state)) continue;
      const srvcs = Number(r.Tot_Srvcs);
      const charge = Math.round(Number(r.Avg_Sbmtd_Chrg));
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      if (
        srvcs < 15 ||
        allowed < img.minIdtfAllowed ||
        charge < img.minIdtfCharge ||
        charge > img.maxIdtfCharge ||
        charge <= allowed + 60
      ) {
        continue;
      }
      const key = `${city}, ${state}`;
      const entry = { city, state, cityState: key, srvcs, charge, allowed };
      // Prefer cleanest affordable IDTF in each city/state
      if (!idtfByCity.has(key) || charge < idtfByCity.get(key).charge) {
        idtfByCity.set(key, entry);
      }
      if (!idtfByState.has(state)) idtfByState.set(state, []);
      idtfByState.get(state).push(entry);
    }

    // Fetch Hospital Outpatient MRF commercial rates from DoltHub (2-step PK lookup)
    let mrfCount = 0;
    try {
      const priceRows = await queryDoltHub(`
        SELECT code, npi_number, payer, price
        FROM prices
        WHERE code = '${img.cpt}'
          AND price >= ${img.minHospRate}
          AND price <= ${img.maxHospRate}
        LIMIT 600
      `);
      const npis = [...new Set(priceRows.map((r) => String(r.npi_number || '').trim()).filter(Boolean))];
      if (npis.length > 0) {
        const inList = npis.map((n) => `'${n.replace(/'/g, '')}'`).join(',');
        const hospRows = await queryDoltHub(`
          SELECT npi_number, name, city, state, publish_date
          FROM hospitals
          WHERE npi_number IN (${inList})
        `);
        const hospMap = new Map(hospRows.map((h) => [String(h.npi_number).trim(), h]));

        // Group best commercial payer per hospital
        const byHosp = new Map();
        for (const pr of priceRows) {
          const payer = cleanPayerName(pr.payer);
          if (!payer) continue;
          const h = hospMap.get(String(pr.npi_number).trim());
          if (!h || !h.name || !h.city || !h.state) continue;
          const city = cleanCity(h.city);
          const state = String(h.state).trim().toUpperCase();
          if (!/^[A-Z]{2}$/.test(state)) continue;
          const price = Math.round(Number(pr.price));
          if (!Number.isFinite(price) || price < img.minHospRate || price > img.maxHospRate) continue;
          const npi = String(pr.npi_number).trim();
          const cur = byHosp.get(npi);
          if (!cur || price > cur.price) {
            byHosp.set(npi, {
              city,
              state,
              cityState: `${city}, ${state}`,
              hopdLabel: classifyHospitalOutpatient(h.name),
              payer,
              price,
              publishYear: String(h.publish_date || '2021').slice(0, 4) || '2021',
            });
          }
        }

        for (const hosp of byHosp.values()) {
          // Try exact same city first; fallback to median-charge IDTF in exact same state
          let idtf = idtfByCity.get(hosp.cityState);
          let sameCity = true;
          if (!idtf) {
            const stateList = idtfByState.get(hosp.state);
            if (!stateList || stateList.length === 0) continue;
            const sorted = [...stateList].sort((a, b) => a.charge - b.charge);
            idtf = sorted[Math.floor(sorted.length * 0.25)];
            sameCity = false;
          }
          const ratio = hosp.price / idtf.charge;
          if (ratio >= 2.6 && ratio <= 12.0 && hosp.price - idtf.charge >= 600) {
            mrfCount++;
            imagingCandidates.push({
              img,
              idtf,
              hosp,
              sameCity,
              ratio,
              gap: hosp.price - idtf.charge,
              score: (sameCity ? 45 : 0) + ratio * 10 + Math.log10(hosp.price - idtf.charge) * 5,
            });
          }
        }
      }
    } catch (err) {
      console.warn(`  DoltHub imaging CPT ${img.cpt} skipped: ${err.message}`);
    }
    console.log(
      `  IDTF CPT ${img.cpt} (${img.shortName}): ${idtfByCity.size} IDTF cities -> ${mrfCount} matched HOPD pairs`
    );
  });

  // Fetch CY 2024 CMS Independent Private Practice (Place=O) vs HOPD in parallel
  console.log('4/4 Fetching CY 2024 CMS Independent Private Practice (Place=O) vs. HOPD data...');
  const officeCandidates = [];

  await mapConcurrent(OFFICE_HOPD_PAIRS, 4, async (cfg) => {
    const raw = await fetchJSON(
      `${CMS_PHYS_API}?filter[HCPCS_Cd]=${cfg.cpt}&filter[Place_Of_Srvc]=O&size=900`
    );
    const officeByCity = new Map();
    const officeByState = new Map();
    for (const r of Array.isArray(raw) ? raw : []) {
      if (!cfg.allowedSpecialties.includes(r.Rndrng_Prvdr_Type)) continue;
      const city = cleanCity(r.Rndrng_Prvdr_City);
      const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      if (!city || !/^[A-Z]{2}$/.test(state)) continue;
      const srvcs = Number(r.Tot_Srvcs);
      const charge = Math.round(Number(r.Avg_Sbmtd_Chrg));
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      if (
        srvcs < 15 ||
        allowed < cfg.minOfficeAllowed ||
        charge < cfg.minOfficeCharge ||
        charge > cfg.maxOfficeCharge ||
        charge <= allowed + 40
      ) {
        continue;
      }
      const key = `${city}, ${state}`;
      const entry = { city, state, cityState: key, srvcs, charge, allowed };
      if (!officeByCity.has(key) || srvcs > officeByCity.get(key).srvcs) {
        officeByCity.set(key, entry);
      }
      if (!officeByState.has(state)) officeByState.set(state, []);
      officeByState.get(state).push(entry);
    }

    let matched = 0;
    if (cfg.mode === 'opps') {
      const oppsMap = oppsByApc.get(cfg.apc) || new Map();
      for (const [cityState, off] of officeByCity.entries()) {
        const hopds = oppsMap.get(cityState);
        if (!hopds || hopds.length === 0) continue;

        // Compare Private Practice Billed Charge vs HOPD Billed Charge in exact same city
        const hopd = [...hopds].sort((a, b) => b.charge - a.charge)[0];
        const ratio = hopd.charge / off.charge;
        if (ratio >= 3.2 && ratio <= 15.0 && hopd.charge - off.charge >= 2500 && hopd.charge <= 45000) {
          matched++;
          officeCandidates.push({
            mode: 'opps',
            cfg,
            off,
            hopd,
            sameCity: true,
            ratio,
            gap: hopd.charge - off.charge,
            score: 40 + ratio * 10 + Math.log10(off.srvcs) * 4,
          });
        }
      }
    } else {
      // Compare Private Practice Billed Charge vs Hospital Outpatient MRF commercial rate
      try {
        const priceRows = await queryDoltHub(`
          SELECT code, npi_number, payer, price
          FROM prices
          WHERE code = '${cfg.cpt}'
            AND price >= ${cfg.minHospRate}
            AND price <= ${cfg.maxHospRate}
          LIMIT 600
        `);
        const npis = [...new Set(priceRows.map((r) => String(r.npi_number || '').trim()).filter(Boolean))];
        if (npis.length > 0) {
          const inList = npis.map((n) => `'${n.replace(/'/g, '')}'`).join(',');
          const hospRows = await queryDoltHub(`
            SELECT npi_number, name, city, state, publish_date
            FROM hospitals
            WHERE npi_number IN (${inList})
          `);
          const hospMap = new Map(hospRows.map((h) => [String(h.npi_number).trim(), h]));
          const byHosp = new Map();
          for (const pr of priceRows) {
            const payer = cleanPayerName(pr.payer);
            if (!payer) continue;
            const h = hospMap.get(String(pr.npi_number).trim());
            if (!h || !h.name || !h.city || !h.state) continue;
            const city = cleanCity(h.city);
            const state = String(h.state).trim().toUpperCase();
            if (!/^[A-Z]{2}$/.test(state)) continue;
            const price = Math.round(Number(pr.price));
            if (!Number.isFinite(price) || price < cfg.minHospRate || price > cfg.maxHospRate) continue;
            const npi = String(pr.npi_number).trim();
            const cur = byHosp.get(npi);
            if (!cur || price > cur.price) {
              byHosp.set(npi, {
                city,
                state,
                cityState: `${city}, ${state}`,
                hopdLabel: classifyHospitalOutpatient(h.name),
                payer,
                price,
                publishYear: String(h.publish_date || '2021').slice(0, 4) || '2021',
              });
            }
          }

          for (const hosp of byHosp.values()) {
            let off = officeByCity.get(hosp.cityState);
            let sameCity = true;
            if (!off) {
              const stateList = officeByState.get(hosp.state);
              if (!stateList || stateList.length === 0) continue;
              const sorted = [...stateList].sort((a, b) => a.charge - b.charge);
              off = sorted[Math.floor(sorted.length * 0.3)];
              sameCity = false;
            }
            const ratio = hosp.price / off.charge;
            if (ratio >= 2.5 && ratio <= 12.0 && hosp.price - off.charge >= 350) {
              matched++;
              officeCandidates.push({
                mode: 'mrf',
                cfg,
                off,
                hosp,
                sameCity,
                ratio,
                gap: hosp.price - off.charge,
                score: (sameCity ? 45 : 0) + ratio * 10 + Math.log10(hosp.price - off.charge) * 4,
              });
            }
          }
        }
      } catch (err) {
        console.warn(`  DoltHub office CPT ${cfg.cpt} skipped: ${err.message}`);
      }
    }
    console.log(
      `  Office CPT ${cfg.cpt} (${cfg.shortName}): ${officeByCity.size} office cities -> ${matched} matched HOPD pairs`
    );
  });

  // =========================================================================
  // Curate Exactly 50 Diverse, High-Impact Site-of-Service Scenarios
  // =========================================================================
  const rounds = [];
  const usedIds = new Set();
  const usedFeeKeys = new Set();
  const cityCount = new Map();
  const stateCount = new Map();
  const procCount = new Map();

  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const cnt = (m, k) => m.get(k) || 0;

  // --- BUCKET 1A: 10 Physician-Owned ASC vs. HOPD (Medicare Allowed Payment Disparity) ---
  ascAllowedCandidates.sort((a, b) => b.score - a.score);
  let ascAllowedPicked = 0;
  for (const pass of [
    { maxCity: 1, maxState: 1, maxProc: 2 },
    { maxCity: 1, maxState: 2, maxProc: 3 },
  ]) {
    if (ascAllowedPicked >= 10) break;
    for (const c of ascAllowedCandidates) {
      if (ascAllowedPicked >= 10) break;
      if (cnt(cityCount, c.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.state) >= pass.maxState) continue;
      if (cnt(procCount, c.pair.procedure) >= pass.maxProc) continue;
      const feeKey = `asc-alowd|${c.pair.cpt}|${c.asc.allowed}|${c.hopd.allowed}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-asc-medicare-${c.city}-${c.state}-${c.pair.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.asc.allowed;
      const targetPrice = c.hopd.allowed;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [
        {
          label: 'Physician-Owned ASC (Medicare Rate)',
          sublabel: `CY 2024 Medicare allowed facility rate (${c.city})`,
          amount: anchorPrice,
          role: 'benchmark',
        },
        {
          label: `${c.hopd.hopdLabel} (Medicare Rate)`,
          sublabel: `CY 2024 Medicare allowed OPPS rate (${c.city})`,
          amount: targetPrice,
          role: 'insurer',
        },
      ];
      if (c.hopd.charge > targetPrice + 1000) {
        prices.push({
          label: `${c.hopd.hopdLabel} (Billed Charge)`,
          sublabel: `Average hospital outpatient sticker bill`,
          amount: c.hopd.charge,
          role: 'sticker',
        });
      }
      prices.sort((a, b) => a.amount - b.amount);

      const slider = computeSlider(anchorPrice, targetPrice, id);
      const hopdRef = withArticle(c.hopd.hopdLabel.toLowerCase().replace(/dept\./g, 'department'));

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: `Physician-Owned ASC vs. ${c.hopd.hopdLabel}`,
        city: c.cityState,
        procedure: c.pair.procedure,
        billingCode: `CPT ${c.pair.cpt} / APC ${c.pair.apc}`,
        category: c.pair.category,
        neutralCategory: c.pair.neutralCategory,
        anomalyTag: 'Site of Service',
        headlineStat: `${ratioStr}× Medicare rate at hospital outpatient`,
        summary: `In ${c.cityState}, Medicare allows ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.pair.procedure))} at a physician-owned ASC versus ${fmtUSD(targetPrice)} at ${hopdRef} in the same city.`,
        promptTitle: `Surgery Center vs. Hospital Outpatient in ${c.city}`,
        promptQuestion: `In ${c.cityState}, Medicare allows an average facility rate of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.pair.procedure))} (CPT ${c.pair.cpt}) at a physician-owned ambulatory surgery center. What does Medicare allow for the exact same procedure across town at ${hopdRef}?`,
        revealTitle: `Medicare Pays ${ratioStr}× More at the Hospital (${gapStr} Extra)`,
        anchorLabel: 'Physician-Owned ASC (Medicare)',
        anchorPrice,
        targetLabel: `${c.hopd.hopdLabel} (Medicare)`,
        targetPrice,
        ...slider,
        prices,
        punchline: `Even under Medicare's regulated rates in ${c.cityState}, ${hopdRef} receives ${fmtUSD(targetPrice)} versus ${fmtUSD(anchorPrice)} at a physician-owned ASC — ${ratioStr}× (${gapStr} more) for the same outpatient procedure.`,
        source: {
          publication: 'CMS — Centers for Medicare & Medicaid Services',
          title: 'Medicare Physician & Other Practitioners (ASC) & Outpatient Hospitals (CY 2024)',
          year: '2024',
          note: `Official CY 2024 CMS ASC & OPPS public datasets comparing Medicare allowed facility rates in ${c.cityState} for CPT ${c.pair.cpt} / APC ${c.pair.apc}; facilities anonymized by type.`,
          url: CMS_PHYS_URL,
        },
      };

      validateRound(round);
      rounds.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, c.cityState);
      inc(stateCount, c.state);
      inc(procCount, c.pair.procedure);
      ascAllowedPicked++;
    }
  }
  console.log(`  Picked ${ascAllowedPicked} ASC vs. HOPD (Medicare Allowed) scenarios.`);

  // --- BUCKET 1B: 10 Physician-Owned ASC vs. HOPD (Same-City Billed Charge Disparity) ---
  ascBilledCandidates.sort((a, b) => b.score - a.score);
  let ascBilledPicked = 0;
  for (const pass of [
    { maxCity: 1, maxState: 1, maxProc: 2 },
    { maxCity: 1, maxState: 2, maxProc: 3 },
    { maxCity: 2, maxState: 3, maxProc: 4 },
  ]) {
    if (ascBilledPicked >= 10) break;
    for (const c of ascBilledCandidates) {
      if (ascBilledPicked >= 10) break;
      if (cnt(cityCount, c.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.state) >= pass.maxState) continue;
      if (cnt(procCount, c.pair.procedure) >= pass.maxProc) continue;
      const feeKey = `asc-bill|${c.pair.cpt}|${c.asc.charge}|${c.hopd.charge}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-asc-billed-${c.city}-${c.state}-${c.pair.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.asc.charge;
      const targetPrice = c.hopd.charge;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [];
      if (c.asc.allowed < anchorPrice - 150) {
        prices.push({
          label: 'ASC Medicare Allowed Rate',
          sublabel: `CY 2024 federal ASC benchmark (${c.city})`,
          amount: c.asc.allowed,
          role: 'benchmark',
        });
      }
      prices.push({
        label: 'Physician-Owned ASC Charge',
        sublabel: `Avg billed charge in ${c.city}`,
        amount: anchorPrice,
        role: 'cash',
      });
      prices.push({
        label: `${c.hopd.hopdLabel} Charge`,
        sublabel: `Avg hospital outpatient billed charge`,
        amount: targetPrice,
        role: 'sticker',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const slider = computeSlider(anchorPrice, targetPrice, id);
      const hopdRef = withArticle(c.hopd.hopdLabel.toLowerCase().replace(/dept\./g, 'department'));

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: `Physician-Owned ASC vs. ${c.hopd.hopdLabel}`,
        city: c.cityState,
        procedure: c.pair.procedure,
        billingCode: `CPT ${c.pair.cpt} / APC ${c.pair.apc}`,
        category: c.pair.category,
        neutralCategory: c.pair.neutralCategory,
        anomalyTag: 'Site of Service',
        headlineStat: `${ratioStr}× higher bill at hospital outpatient`,
        summary: `In ${c.cityState}, a physician-owned ASC bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.pair.procedure))} while ${hopdRef} across town bills ${fmtUSD(targetPrice)}.`,
        promptTitle: `${c.pair.shortName}: ASC vs. Hospital in ${c.city}`,
        promptQuestion: `In ${c.cityState}, a physician-owned ambulatory surgery center bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.pair.procedure))} (CPT ${c.pair.cpt}). What is the average billed charge for the same surgery across town at ${hopdRef}?`,
        revealTitle: `${ratioStr}× Higher at the Hospital Outpatient Dept. (${gapStr} Gap)`,
        anchorLabel: 'Physician-Owned ASC Charge',
        anchorPrice,
        targetLabel: `${c.hopd.hopdLabel} Charge`,
        targetPrice,
        ...slider,
        prices,
        punchline: `Across town in ${c.cityState}, ${hopdRef} bills ${fmtUSD(targetPrice)} versus ${fmtUSD(anchorPrice)} at a physician-owned ASC — a ${gapStr} (${ratioStr}×) site-of-service gap.`,
        source: {
          publication: 'CMS — Centers for Medicare & Medicaid Services',
          title: 'Medicare Physician & Other Practitioners (ASC) & Outpatient Hospitals (CY 2024)',
          year: '2024',
          note: `Official CY 2024 CMS ASC & OPPS public datasets comparing average billed charges in ${c.cityState} for CPT ${c.pair.cpt} / APC ${c.pair.apc}; facilities anonymized by type.`,
          url: CMS_OUTPATIENT_URL,
        },
      };

      validateRound(round);
      rounds.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, c.cityState);
      inc(stateCount, c.state);
      inc(procCount, c.pair.procedure);
      ascBilledPicked++;
    }
  }
  console.log(`  Picked ${ascBilledPicked} ASC vs. HOPD (Billed Charge) scenarios.`);

  // --- BUCKET 2: 15 Independent Imaging Center (IDTF) vs. Hospital Outpatient Dept. ---
  imagingCandidates.sort((a, b) => b.score - a.score);
  let imagingPicked = 0;
  for (const pass of [
    { maxCity: 1, maxState: 1, maxProc: 2 },
    { maxCity: 1, maxState: 2, maxProc: 3 },
    { maxCity: 2, maxState: 3, maxProc: 4 },
  ]) {
    if (imagingPicked >= 15) break;
    for (const c of imagingCandidates) {
      if (imagingPicked >= 15) break;
      if (cnt(cityCount, c.hosp.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.hosp.state) >= pass.maxState + 1) continue;
      if (cnt(procCount, c.img.procedure) >= pass.maxProc) continue;
      const feeKey = `img|${c.img.cpt}|${c.idtf.charge}|${c.hosp.price}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-imaging-${c.hosp.city}-${c.hosp.state}-${c.img.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.idtf.charge;
      const targetPrice = c.hosp.price;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);

      const prices = [
        {
          label: 'Independent Imaging (Medicare Rate)',
          sublabel: `CY 2024 CMS IDTF allowed rate (${c.idtf.city}, ${c.idtf.state})`,
          amount: c.idtf.allowed,
          role: 'benchmark',
        },
        {
          label: 'Independent Imaging Center Charge',
          sublabel: `CY 2024 avg billed charge (${c.idtf.city}, ${c.idtf.state})`,
          amount: anchorPrice,
          role: 'cash',
        },
        {
          label: `${c.hosp.hopdLabel} (${c.hosp.payer})`,
          sublabel: `Commercial in-network rate (${c.hosp.city}, ${c.hosp.state})`,
          amount: targetPrice,
          role: 'sticker',
        },
      ];
      prices.sort((a, b) => a.amount - b.amount);

      const slider = computeSlider(anchorPrice, targetPrice, id);
      const hopdRef = withArticle(c.hosp.hopdLabel.toLowerCase().replace(/dept\./g, 'department'));
      const locPhrase = c.sameCity
        ? `In ${c.hosp.cityState}`
        : `In ${c.hosp.state} (${c.idtf.city} vs. ${c.hosp.city})`;

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: `Independent Imaging Center vs. ${c.hosp.hopdLabel}`,
        city: c.hosp.cityState,
        procedure: c.img.procedure,
        billingCode: `CPT ${c.img.cpt}`,
        category: c.img.category,
        neutralCategory: c.img.neutralCategory,
        anomalyTag: 'Site of Service',
        headlineStat: `${ratioStr}× independent imaging center bill`,
        summary: `${locPhrase}, an independent imaging center bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.img.procedure))} (CPT ${c.img.cpt}) while ${c.hosp.payer}'s negotiated rate at ${hopdRef} is ${fmtUSD(targetPrice)}.`,
        promptTitle: `Independent Imaging vs. Hospital ${c.img.shortName} in ${c.hosp.city}`,
        promptQuestion: `${locPhrase}, a freestanding independent imaging center bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.img.procedure))} (CPT ${c.img.cpt}). What is ${c.hosp.payer}'s negotiated rate for the exact same scan at ${hopdRef}?`,
        revealTitle: `${c.hosp.payer} Pays Hospital ${ratioStr}× the Imaging Center's Full Bill`,
        anchorLabel: 'Independent Imaging Center',
        anchorPrice,
        targetLabel: `${c.hosp.hopdLabel} (${c.hosp.payer})`,
        targetPrice,
        ...slider,
        prices,
        punchline: `Even before insurance discounts, the independent imaging center bills ${fmtUSD(anchorPrice)} (Medicare allows ${fmtUSD(c.idtf.allowed)}) — yet ${c.hosp.payer} pays ${hopdRef} ${fmtUSD(targetPrice)} (${ratioStr}× / ${gapStr} more) for the same CPT ${c.img.cpt} scan.`,
        source: {
          publication: 'CMS IDTF (CY 2024) & Hospital Price Transparency MRF',
          title: 'CMS Medicare Physician/IDTF (CY 2024) vs. Hospital Outpatient MRF Disclosure',
          year: '2024',
          note: `Combines official CY 2024 CMS IDTF data (${c.idtf.cityState}) with hospital outpatient MRF commercial disclosure (${c.hosp.cityState}) for CPT ${c.img.cpt}; facilities anonymized by type.`,
          url: CMS_PHYS_URL,
        },
      };

      validateRound(round);
      rounds.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, c.hosp.cityState);
      inc(stateCount, c.hosp.state);
      inc(procCount, c.img.procedure);
      imagingPicked++;
    }
  }
  console.log(`  Picked ${imagingPicked} Independent Imaging Center vs. HOPD scenarios.`);

  // --- BUCKET 3: 15 Independent Private Practice vs. Hospital Outpatient Dept. ---
  officeCandidates.sort((a, b) => b.score - a.score);
  const TARGET_TOTAL = 50;
  const officeTarget = TARGET_TOTAL - rounds.length;
  let officePicked = 0;

  for (const pass of [
    { maxCity: 1, maxState: 2, maxProc: 3 },
    { maxCity: 2, maxState: 3, maxProc: 4 },
    { maxCity: 2, maxState: 5, maxProc: 6 },
  ]) {
    if (officePicked >= officeTarget) break;
    for (const c of officeCandidates) {
      if (officePicked >= officeTarget) break;
      const targetCityState = c.mode === 'opps' ? c.off.cityState : c.hosp.cityState;
      const targetCity = c.mode === 'opps' ? c.off.city : c.hosp.city;
      const targetState = c.mode === 'opps' ? c.off.state : c.hosp.state;
      if (cnt(cityCount, targetCityState) >= pass.maxCity) continue;
      if (cnt(stateCount, targetState) >= pass.maxState + 1) continue;
      if (cnt(procCount, c.cfg.procedure) >= pass.maxProc + 1) continue;

      const anchorPrice = c.off.charge;
      const targetPrice = c.mode === 'opps' ? c.hopd.charge : c.hosp.price;
      const feeKey = `off|${c.cfg.cpt}|${anchorPrice}|${targetPrice}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-practice-${targetCity}-${targetState}-${c.cfg.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const practiceLabel = c.cfg.practiceLabel;
      const practiceRef = withArticle(practiceLabel.toLowerCase());
      const hopdLabel = c.mode === 'opps' ? c.hopd.hopdLabel : c.hosp.hopdLabel;
      const hopdRef = withArticle(hopdLabel.toLowerCase().replace(/dept\./g, 'department'));

      let prices;
      let promptTitle;
      let promptQuestion;
      let revealTitle;
      let summary;
      let punchline;
      let targetLabel;
      let billingCode;
      let source;

      if (c.mode === 'opps') {
        billingCode = `CPT ${c.cfg.cpt} / APC ${c.cfg.apc}`;
        targetLabel = `${hopdLabel} Charge`;
        prices = [
          {
            label: 'Private Practice (Medicare Rate)',
            sublabel: `CY 2024 Medicare non-facility rate (${targetCity})`,
            amount: c.off.allowed,
            role: 'benchmark',
          },
          {
            label: `${practiceLabel} Charge`,
            sublabel: `CY 2024 avg in-office billed charge (${targetCity})`,
            amount: anchorPrice,
            role: 'cash',
          },
          {
            label: `${hopdLabel} Charge`,
            sublabel: `CY 2024 avg hospital outpatient bill (${targetCity})`,
            amount: targetPrice,
            role: 'sticker',
          },
        ];
        promptTitle = `Private Practice vs. Hospital ${c.cfg.shortName} in ${targetCity}`;
        promptQuestion = `In ${targetCityState}, ${practiceRef} bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.cfg.procedure))} (CPT ${c.cfg.cpt}) performed in-office. What is the average billed charge for the same procedure across town at ${hopdRef}?`;
        revealTitle = `${ratioStr}× Higher at the Hospital Dept. (${gapStr} Gap)`;
        summary = `In ${targetCityState}, ${practiceRef} bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.cfg.procedure))} while ${hopdRef} across town bills ${fmtUSD(targetPrice)}.`;
        punchline = `Moving ${withArticle(formatProcInline(c.cfg.procedure))} from ${practiceRef} (${fmtUSD(anchorPrice)}) to ${hopdRef} (${fmtUSD(targetPrice)}) in ${targetCityState} multiplies the average bill ${ratioStr}× (+${gapStr}).`;
        source = {
          publication: 'CMS — Centers for Medicare & Medicaid Services',
          title: 'Medicare Physician (Office) & Outpatient Hospitals (CY 2024)',
          year: '2024',
          note: `Official CY 2024 CMS Physician (Place of Service = Office) & OPPS public datasets in ${targetCityState} for CPT ${c.cfg.cpt} / APC ${c.cfg.apc}; providers anonymized by type.`,
          url: CMS_PHYS_URL,
        };
      } else {
        billingCode = `CPT ${c.cfg.cpt}`;
        targetLabel = `${hopdLabel} (${c.hosp.payer})`;
        const locPhrase = c.sameCity
          ? `In ${targetCityState}`
          : `In ${targetState} (${c.off.city} vs. ${targetCity})`;
        prices = [
          {
            label: 'Private Practice (Medicare Rate)',
            sublabel: `CY 2024 Medicare non-facility rate (${c.off.city}, ${c.off.state})`,
            amount: c.off.allowed,
            role: 'benchmark',
          },
          {
            label: `${practiceLabel} Charge`,
            sublabel: `CY 2024 avg in-office billed charge (${c.off.city}, ${c.off.state})`,
            amount: anchorPrice,
            role: 'cash',
          },
          {
            label: `${hopdLabel} (${c.hosp.payer})`,
            sublabel: `Commercial in-network rate (${targetCityState})`,
            amount: targetPrice,
            role: 'sticker',
          },
        ];
        promptTitle = `Private Practice vs. Hospital ${c.cfg.shortName} in ${targetCity}`;
        promptQuestion = `${locPhrase}, ${practiceRef} bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.cfg.procedure))} (CPT ${c.cfg.cpt}) in-office. What is ${c.hosp.payer}'s negotiated rate for the exact same code at ${hopdRef}?`;
        revealTitle = `${c.hosp.payer} Pays Hospital ${ratioStr}× the Private Office Bill`;
        summary = `${locPhrase}, ${practiceRef} bills an average of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.cfg.procedure))} (CPT ${c.cfg.cpt}) while ${c.hosp.payer} pays ${hopdRef} ${fmtUSD(targetPrice)}.`;
        punchline = `${practiceRef.charAt(0).toUpperCase() + practiceRef.slice(1)} bills ${fmtUSD(anchorPrice)} in-office (Medicare allows ${fmtUSD(c.off.allowed)}), yet ${c.hosp.payer}'s negotiated hospital outpatient rate is ${fmtUSD(targetPrice)} — ${ratioStr}× (${gapStr} more) for the exact same CPT ${c.cfg.cpt}.`;
        source = {
          publication: 'CMS Physician Data (CY 2024) & Hospital Price Transparency MRF',
          title: 'CMS Medicare Physician (Office, CY 2024) vs. Hospital Outpatient MRF',
          year: '2024',
          note: `Combines official CY 2024 CMS Physician office data (${c.off.cityState}) with hospital outpatient MRF commercial rate (${targetCityState}) for CPT ${c.cfg.cpt}; providers anonymized by type.`,
          url: DOLTHUB_URL,
        };
      }

      prices.sort((a, b) => a.amount - b.amount);
      const slider = computeSlider(anchorPrice, targetPrice, id);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: `${practiceLabel} vs. ${hopdLabel}`,
        city: targetCityState,
        procedure: c.cfg.procedure,
        billingCode,
        category: c.cfg.category,
        neutralCategory: c.cfg.neutralCategory,
        anomalyTag: 'Site of Service',
        headlineStat: `${ratioStr}× private practice bill at hospital`,
        summary,
        promptTitle,
        promptQuestion,
        revealTitle,
        anchorLabel: practiceLabel,
        anchorPrice,
        targetLabel,
        targetPrice,
        ...slider,
        prices,
        punchline,
        source,
      };

      validateRound(round);
      rounds.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, targetCityState);
      inc(stateCount, targetState);
      inc(procCount, c.cfg.procedure);
      officePicked++;
    }
  }
  console.log(`  Picked ${officePicked} Independent Private Practice vs. HOPD scenarios.`);

  // Assign sequential roundNumbers starting at 104 (after 8 flagship + 95 CMS hospital rounds)
  rounds.forEach((r, idx) => {
    r.roundNumber = idx + 104;
  });

  const uniqueCities = new Set(rounds.map((r) => r.city));
  const uniqueStates = new Set(rounds.map((r) => r.city.split(', ')[1]));
  const uniqueProcs = new Set(rounds.map((r) => r.procedure));
  const catCounts = {};
  for (const r of rounds) {
    validateRound(r);
    catCounts[r.neutralCategory] = (catCounts[r.neutralCategory] || 0) + 1;
  }

  const tsContent = `// AUTO-GENERATED by scripts/fetch_site_of_service_cases.mjs from live official public APIs:
//   - CMS Medicare Physician & Other Practitioners - by Provider and Service (CY 2024 latest)
//   - CMS Medicare Outpatient Hospitals - by Provider and Service (CY 2024 latest, OPPS)
//   - CMS Hospital Price Transparency MRF filings (via DoltHub public archive)
//   All facilities and providers are strictly anonymized by facility category.
//
// Generated: ${new Date().toISOString()}
// Total verified Site-of-Service scenarios: ${rounds.length}
// Cities: ${uniqueCities.size} | States: ${uniqueStates.size} | Procedures: ${uniqueProcs.size}

import type { GameRound } from './cases';

export const SITE_OF_SERVICE_ROUNDS: GameRound[] = ${JSON.stringify(rounds, null, 2)};
`;

  await fs.writeFile(OUTPUT_PATH, tsContent, 'utf8');
  console.log('\n=== SITE-OF-SERVICE GENERATION COMPLETE ===');
  console.log(`Written: ${OUTPUT_PATH}`);
  console.log(`Total scenarios: ${rounds.length}`);
  console.log(`Unique cities: ${uniqueCities.size} | Unique states: ${uniqueStates.size} | Unique procedures: ${uniqueProcs.size}`);
  console.log('Buckets:', {
    ascMedicareAllowed: ascAllowedPicked,
    ascBilledCharge: ascBilledPicked,
    independentImaging: imagingPicked,
    independentPractice: officePicked,
  });
  console.log('By neutralCategory:', catCounts);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
