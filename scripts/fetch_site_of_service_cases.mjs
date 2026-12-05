#!/usr/bin/env node
/**
 * Fetches 100% REAL, publicly auditable U.S. Site-of-Service pricing data using ONLY
 * real money paid or negotiated — ZERO chargemaster / gross / billed / sticker charges!
 *
 * Live Data Sources:
 *   1. CMS Medicare Physician & Other Practitioners — by Provider and Service (CY 2024 latest)
 *      - Ambulatory Surgical Centers (ASCs): Avg_Mdcr_Alowd_Amt & Avg_Mdcr_Pymt_Amt ONLY
 *      - Independent Diagnostic Testing Facilities (IDTFs / Independent Imaging Centers): Avg_Mdcr_Alowd_Amt ONLY
 *      - Independent Private Practices (Place_Of_Srvc = 'O'): Avg_Mdcr_Alowd_Amt ONLY
 *   2. CMS Medicare Outpatient Hospitals — by Provider and Service (CY 2024 latest, OPPS): Avg_Mdcr_Alowd_Amt & Avg_Mdcr_Pymt_Amt ONLY
 *   3. CMS Hospital Price Transparency MRF filings (via DoltHub public archive): Commercial negotiated rates ONLY
 *
 * Curates 50 diverse, verified, strictly anonymized, spoiler-free, zero-chargemaster
 * Site-of-Service GameRound scenarios and writes src/data/siteOfServiceCases.ts:
 *   - 25 Physician-Owned ASC vs. Hospital Outpatient Dept. (15 same-city Medicare Allowed + 10 ASC Medicare vs. HOPD Commercial)
 *   - 13 Independent Imaging Center vs. Hospital Outpatient Dept. (IDTF Medicare Allowed vs. HOPD Commercial)
 *   - 12 Independent Private Practice vs. Hospital Outpatient Dept. (6 same-city Medicare Allowed + 6 Office Medicare vs. HOPD Commercial)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'src', 'data', 'siteOfServiceCases.ts');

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
// 1. ASC <-> HOPD 1-to-1 Clinical Procedure Mappings (CY 2024 CMS + MRF)
// =========================================================================
const ASC_HOPD_PAIRS = [
  { cpt: '66984', apc: '5491', procedure: 'Cataract Eye Surgery', shortName: 'Cataract Surgery', category: 'surgery', neutralCategory: 'Surgical Care', minAscAllowed: 900, minHospComm: 2200, maxHospComm: 24000 },
  { cpt: '45380', apc: '5313', procedure: 'Colonoscopy with Biopsy', shortName: 'Colonoscopy w/ Biopsy', category: 'outpatient', neutralCategory: 'Diagnostic & Lab', minAscAllowed: 450, minHospComm: 1600, maxHospComm: 15000 },
  { cpt: '45385', apc: '5313', procedure: 'Colonoscopy with Polyp Removal', shortName: 'Colonoscopy Polyp Removal', category: 'outpatient', neutralCategory: 'Diagnostic & Lab', minAscAllowed: 500, minHospComm: 1600, maxHospComm: 15000 },
  { cpt: '43239', apc: '5302', procedure: 'Upper GI Endoscopy with Biopsy', shortName: 'Upper GI Endoscopy', category: 'outpatient', neutralCategory: 'Diagnostic & Lab', minAscAllowed: 400, minHospComm: 1400, maxHospComm: 14000 },
  { cpt: '29881', apc: '5113', procedure: 'Knee Arthroscopy (Meniscus Surgery)', shortName: 'Knee Arthroscopy', category: 'surgery', neutralCategory: 'Surgical Care', minAscAllowed: 1100, minHospComm: 3000, maxHospComm: 35000 },
  { cpt: '29827', apc: '5114', procedure: 'Arthroscopic Rotator Cuff Repair', shortName: 'Rotator Cuff Surgery', category: 'surgery', neutralCategory: 'Surgical Care', minAscAllowed: 2000, minHospComm: 5000, maxHospComm: 45000 },
  { cpt: '47562', apc: '5361', procedure: 'Laparoscopic Gallbladder Removal', shortName: 'Gallbladder Surgery', category: 'surgery', neutralCategory: 'Surgical Care', minAscAllowed: 1600, minHospComm: 4500, maxHospComm: 48000 },
  { cpt: '52356', apc: '5375', procedure: 'Kidney Stone Lithotripsy', shortName: 'Kidney Stone Surgery', category: 'surgery', neutralCategory: 'Surgical Care', minAscAllowed: 1800, minHospComm: 4500, maxHospComm: 45000 },
  { cpt: '49505', apc: '5341', procedure: 'Inguinal Hernia Repair', shortName: 'Hernia Repair', category: 'surgery', neutralCategory: 'Surgical Care', minAscAllowed: 1100, minHospComm: 3200, maxHospComm: 35000 },
  { cpt: '64721', apc: '5431', procedure: 'Carpal Tunnel Release Surgery', shortName: 'Carpal Tunnel Surgery', category: 'surgery', neutralCategory: 'Surgical Care', minAscAllowed: 700, minHospComm: 2000, maxHospComm: 22000 },
  { cpt: '19301', apc: '5092', procedure: 'Outpatient Breast Lumpectomy', shortName: 'Breast Lumpectomy', category: 'surgery', neutralCategory: 'Surgical Care', minAscAllowed: 700, minHospComm: 2500, maxHospComm: 28000 },
];

// =========================================================================
// 2. Independent Imaging Center (IDTF Medicare Allowed) <-> HOPD Commercial MRF
// =========================================================================
const IMAGING_CPTS = [
  { cpt: '70553', procedure: 'Brain MRI (With & Without Contrast)', shortName: 'Brain MRI', category: 'imaging', neutralCategory: 'Outpatient Imaging', minIdtfAllowed: 220, minHospRate: 1200, maxHospRate: 14000 },
  { cpt: '70551', procedure: 'Brain MRI (Without Contrast)', shortName: 'Brain MRI', category: 'imaging', neutralCategory: 'Outpatient Imaging', minIdtfAllowed: 160, minHospRate: 1000, maxHospRate: 12000 },
  { cpt: '73721', procedure: 'Knee MRI Scan', shortName: 'Knee MRI', category: 'imaging', neutralCategory: 'Outpatient Imaging', minIdtfAllowed: 150, minHospRate: 950, maxHospRate: 11000 },
  { cpt: '72148', procedure: 'Lower Back (Lumbar) MRI', shortName: 'Lumbar Spine MRI', category: 'imaging', neutralCategory: 'Outpatient Imaging', minIdtfAllowed: 150, minHospRate: 950, maxHospRate: 11000 },
  { cpt: '74177', procedure: 'Abdomen & Pelvis CT Scan', shortName: 'Abdominal CT Scan', category: 'imaging', neutralCategory: 'Outpatient Imaging', minIdtfAllowed: 180, minHospRate: 1100, maxHospRate: 12000 },
  { cpt: '70450', procedure: 'Head CT Scan', shortName: 'Head CT Scan', category: 'imaging', neutralCategory: 'Outpatient Imaging', minIdtfAllowed: 80, minHospRate: 600, maxHospRate: 8500 },
  { cpt: '71260', procedure: 'Chest CT Scan (With Contrast)', shortName: 'Chest CT Scan', category: 'imaging', neutralCategory: 'Outpatient Imaging', minIdtfAllowed: 120, minHospRate: 800, maxHospRate: 9500 },
  { cpt: '76700', procedure: 'Complete Abdominal Ultrasound', shortName: 'Abdominal Ultrasound', category: 'imaging', neutralCategory: 'Outpatient Imaging', minIdtfAllowed: 85, minHospRate: 450, maxHospRate: 5500 },
];

// =========================================================================
// 3. Independent Private Practice (Place=O Medicare Allowed) <-> HOPD (OPPS Allowed OR Commercial MRF)
// =========================================================================
const OFFICE_HOPD_PAIRS = [
  { mode: 'opps', cpt: '43239', apc: '5302', procedure: 'Upper GI Endoscopy with Biopsy', shortName: 'Upper GI Endoscopy', category: 'outpatient', neutralCategory: 'Diagnostic & Lab', allowedSpecialties: ['Gastroenterology', 'General Surgery'], practiceLabel: 'Independent Gastroenterology Practice', minOfficeAllowed: 220 },
  { mode: 'opps', cpt: '52000', apc: '5372', procedure: 'Diagnostic Bladder Cystoscopy', shortName: 'Bladder Cystoscopy', category: 'outpatient', neutralCategory: 'Diagnostic & Lab', allowedSpecialties: ['Urology'], practiceLabel: 'Independent Urology Practice', minOfficeAllowed: 160 },
  { mode: 'opps', cpt: '11406', apc: '5072', procedure: 'Benign Skin Lesion Excision', shortName: 'Lesion Excision', category: 'surgery', neutralCategory: 'Surgical Care', allowedSpecialties: ['Dermatology', 'General Surgery', 'Plastic and Reconstructive Surgery'], practiceLabel: 'Independent Dermatology Practice', minOfficeAllowed: 130 },
  { mode: 'opps', cpt: '19083', apc: '5072', procedure: 'Ultrasound-Guided Breast Biopsy', shortName: 'Breast Biopsy', category: 'lab', neutralCategory: 'Diagnostic & Lab', allowedSpecialties: ['Diagnostic Radiology', 'General Surgery', 'Interventional Radiology'], practiceLabel: 'Independent Private Practice', minOfficeAllowed: 380 },
  { mode: 'mrf', cpt: '93306', procedure: 'Complete Echocardiogram (Heart Ultrasound)', shortName: 'Echocardiogram', category: 'imaging', neutralCategory: 'Cardiac Care', allowedSpecialties: ['Cardiology', 'Interventional Cardiology', 'Internal Medicine'], practiceLabel: 'Independent Cardiology Practice', minOfficeAllowed: 140, minHospRate: 900, maxHospRate: 9500 },
  { mode: 'mrf', cpt: '45378', procedure: 'Diagnostic Colonoscopy', shortName: 'Diagnostic Colonoscopy', category: 'outpatient', neutralCategory: 'Diagnostic & Lab', allowedSpecialties: ['Gastroenterology', 'Colorectal Surgery (Proctology)', 'General Surgery'], practiceLabel: 'Independent Gastroenterology Practice', minOfficeAllowed: 240, minHospRate: 1400, maxHospRate: 13000 },
  { mode: 'mrf', cpt: '99214', procedure: 'Established Specialist Clinic Visit (Level 4)', shortName: 'Specialist Clinic Visit', category: 'outpatient', neutralCategory: 'Emergency & Inpatient', allowedSpecialties: ['Internal Medicine', 'Family Practice', 'Cardiology', 'Endocrinology', 'Neurology'], practiceLabel: 'Independent Private Practice', minOfficeAllowed: 105, minHospRate: 400, maxHospRate: 3200 },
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
  if (/\b(GROSS|CHARGE|LIST|STANDARD|MAX|MIN|DE-?IDENTIFIED|CASH|SELF)\b/i.test(s)) return null;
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

const BANNED_NAME_PATTERNS = [
  /\bDr\.\s/i,
  /\b(M\.?D\.?|D\.?O\.?)\b/,
  /\b(Aurora St|Mass General|Massachusetts General|Sutter|California Pacific|CPMC|University of |Univ\.? of |Memorial Regional|HCA\b|Moffitt|Cedars-?Sinai|Mayo\b|Cleveland Clinic|Mount Sinai|NYU|Langone|Kaiser|Stanford Health|Johns Hopkins|Baptist Health|AdventHealth|Providence Health|Ascension|Baylor|Methodist Hospital|Mercy Hospital|Banner Health|Atrium Health|Intermountain|Northwell|Ochsner|Presbyterian|Montefiore|UCSF|UCLA|UPMC|St\.?\s+(Luke|Jude|Francis|Joseph'?s|Mary|Vincent|Mark|Clair|Dominic)|Sacred Heart|Samaritan|Grady Memorial|Parkland|Temple University|Brigham|Christus|TriStar|Bon Secours|Abbott Northwestern|Froedtert|Geisinger|Kettering Health|Wellstar|CCN\s+\d|NPI\s+\d)/i,
];

function validateRound(round) {
  for (const p of round.prices) {
    if (p.role === 'sticker') {
      throw new Error(`CHARGEMASTER ROLE in ${round.id}: "${p.label}" has role='sticker'`);
    }
  }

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
    if (BANNED_CHARGEMASTER_RE.test(val)) {
      throw new Error(`CHARGEMASTER WORDING in ${round.id}.${field}: "${val}"`);
    }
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
      throw new Error(`SPOILER in ${round.id}.${field}: contains target ${targetFmt}`);
    }
    if (field === 'promptTitle' && val.includes('$')) {
      throw new Error(`SPOILER in ${round.id}.promptTitle: contains $`);
    }
    for (const pat of FORBIDDEN_PROMPT_PATTERNS) {
      if (pat.test(val)) {
        throw new Error(`SPOILER in ${round.id}.${field}: matched ${pat}`);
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
  if (new Set(amounts).size !== amounts.length) {
    throw new Error(`DUPLICATE prices in ${round.id}`);
  }
  for (let i = 1; i < amounts.length; i++) {
    if (amounts[i] < amounts[i - 1]) throw new Error(`UNSORTED prices in ${round.id}`);
  }
}

async function fetchDoltCommercialForCode(cpt, minRate, maxRate) {
  const allRows = [];
  for (const off of [0, 500]) {
    try {
      const chunk = await queryDoltHub(`
        SELECT code, npi_number, payer, price
        FROM prices
        WHERE code = '${cpt}'
          AND price >= ${minRate}
          AND price <= ${maxRate}
        LIMIT 500 OFFSET ${off}
      `);
      if (chunk.length === 0) break;
      allRows.push(...chunk);
      if (chunk.length < 500) break;
    } catch {
      break;
    }
  }
  if (allRows.length === 0) return [];
  const npis = [...new Set(allRows.map((r) => String(r.npi_number || '').trim()).filter(Boolean))];
  const hospMap = new Map();
  for (let i = 0; i < npis.length; i += 80) {
    const slice = npis.slice(i, i + 80);
    const inList = slice.map((n) => `'${n.replace(/'/g, '')}'`).join(',');
    try {
      const hRows = await queryDoltHub(`
        SELECT npi_number, name, city, state, publish_date
        FROM hospitals
        WHERE npi_number IN (${inList})
      `);
      for (const h of hRows) hospMap.set(String(h.npi_number).trim(), h);
    } catch {
      // continue
    }
  }
  const byHosp = new Map();
  for (const pr of allRows) {
    const payer = cleanPayerName(pr.payer);
    if (!payer) continue;
    const npi = String(pr.npi_number).trim();
    const h = hospMap.get(npi);
    if (!h || !h.name || !h.city || !h.state) continue;
    const city = cleanCity(h.city);
    const state = String(h.state).trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(state) || city.length < 2) continue;
    const price = Math.round(Number(pr.price));
    if (!Number.isFinite(price) || price < minRate || price > maxRate) continue;
    const cur = byHosp.get(npi);
    if (!cur || price > cur.price) {
      byHosp.set(npi, {
        npi,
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
  return [...byHosp.values()];
}

// =========================================================================
// Main Fetch & Curate Pipeline (100% Real Paid / Negotiated Money ONLY!)
// =========================================================================
async function main() {
  const uniqueApcs = [
    ...new Set([
      ...ASC_HOPD_PAIRS.map((p) => p.apc),
      ...OFFICE_HOPD_PAIRS.filter((p) => p.mode === 'opps').map((p) => p.apc),
    ]),
  ];
  console.log(`1/4 Fetching CY 2024 CMS Outpatient Hospital (OPPS) Medicare Allowed/Paid for ${uniqueApcs.length} APCs...`);
  const oppsByApc = new Map();
  await mapConcurrent(uniqueApcs, 6, async (apc) => {
    const raw = await fetchJSON(`${CMS_OUTPATIENT_API}?filter[APC_Cd]=${apc}&size=2500`);
    const byCity = new Map();
    const byState = new Map();
    for (const r of Array.isArray(raw) ? raw : []) {
      const city = cleanCity(r.Rndrng_Prvdr_City);
      const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      if (!city || !/^[A-Z]{2}$/.test(state)) continue;
      const services = Number(r.CAPC_Srvcs);
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      const paid = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
      if (services < 15 || allowed < 300 || paid < 200) continue;
      const key = `${city}, ${state}`;
      const item = {
        city,
        state,
        cityState: key,
        hopdLabel: classifyHospitalOutpatient(r.Rndrng_Prvdr_Org_Name),
        services,
        allowed,
        paid,
      };
      if (!byCity.has(key)) byCity.set(key, []);
      byCity.get(key).push(item);
      if (!byState.has(state)) byState.set(state, []);
      byState.get(state).push(allowed);
    }
    oppsByApc.set(apc, { byCity, byState });
    console.log(`  APC ${apc}: ${byCity.size} unique cities`);
  });

  console.log('2/4 Fetching CY 2024 CMS ASC Medicare Allowed + HOPD Commercial MRF...');
  const ascMedicareCandidates = [];
  const ascCommCandidates = [];

  await mapConcurrent(ASC_HOPD_PAIRS, 6, async (pair) => {
    const raw = await fetchJSON(
      `${CMS_PHYS_API}?filter[Rndrng_Prvdr_Type]=Ambulatory%20Surgical%20Center&filter[HCPCS_Cd]=${pair.cpt}&size=700`
    );
    const oppsObj = oppsByApc.get(pair.apc) || { byCity: new Map(), byState: new Map() };

    const ascByCity = new Map();
    const ascByState = new Map();
    for (const r of Array.isArray(raw) ? raw : []) {
      const city = cleanCity(r.Rndrng_Prvdr_City);
      const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      if (!city || !/^[A-Z]{2}$/.test(state)) continue;
      const srvcs = Number(r.Tot_Srvcs);
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      const paid = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
      if (srvcs < 20 || allowed < pair.minAscAllowed || paid < 200) continue;
      const key = `${city}, ${state}`;
      const entry = { city, state, cityState: key, srvcs, allowed, paid };
      if (!ascByCity.has(key) || srvcs > ascByCity.get(key).srvcs) {
        ascByCity.set(key, entry);
      }
      if (!ascByState.has(state)) ascByState.set(state, []);
      ascByState.get(state).push(entry);
    }

    // Same-city ASC Medicare Allowed vs. HOPD Medicare Allowed
    for (const [cityState, asc] of ascByCity.entries()) {
      const hopds = oppsObj.byCity.get(cityState);
      if (!hopds || hopds.length === 0) continue;
      const hopd = [...hopds].sort((a, b) => b.allowed - a.allowed)[0];
      const ratio = hopd.allowed / asc.allowed;
      if (ratio >= 1.65 && ratio <= 4.5 && hopd.allowed - asc.allowed >= 500) {
        ascMedicareCandidates.push({
          pair,
          cityState,
          city: asc.city,
          state: asc.state,
          asc,
          hopd,
          ratio,
          gap: hopd.allowed - asc.allowed,
          score: ratio * 22 + Math.log10(asc.srvcs + hopd.services) * 5,
        });
      }
    }

    // ASC Medicare Allowed vs. Hospital Outpatient Commercial Negotiated Rate (DoltHub MRF)
    const commHosps = await fetchDoltCommercialForCode(pair.cpt, pair.minHospComm, pair.maxHospComm);
    for (const hosp of commHosps) {
      let asc = ascByCity.get(hosp.cityState);
      let sameCity = true;
      if (!asc) {
        const list = ascByState.get(hosp.state);
        if (!list || list.length === 0) continue;
        const sorted = [...list].sort((a, b) => a.allowed - b.allowed);
        asc = sorted[Math.floor(sorted.length / 2)];
        sameCity = false;
      }
      // Optional HOPD Medicare Allowed context bar
      const hopdList = oppsObj.byCity.get(hosp.cityState);
      const hopdMdcr = hopdList ? hopdList[0].allowed : null;
      const ratio = hosp.price / asc.allowed;
      if (ratio >= 2.8 && ratio <= 12.0 && hosp.price - asc.allowed >= 1200) {
        ascCommCandidates.push({
          pair,
          asc,
          hosp,
          hopdMdcr,
          sameCity,
          ratio,
          gap: hosp.price - asc.allowed,
          score: (sameCity ? 40 : 0) + ratio * 12 + Math.log10(hosp.price - asc.allowed) * 5,
        });
      }
    }
    console.log(
      `  ASC CPT ${pair.cpt} (${pair.shortName}): ${ascByCity.size} ASC cities | cum: mdcr=${ascMedicareCandidates.length} comm=${ascCommCandidates.length}`
    );
  });

  console.log('3/4 Fetching CY 2024 CMS IDTF Medicare Allowed vs. HOPD Commercial MRF...');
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
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      const paid = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
      if (srvcs < 15 || allowed < img.minIdtfAllowed || paid < 50) continue;
      const key = `${city}, ${state}`;
      const entry = { city, state, cityState: key, srvcs, allowed, paid };
      if (!idtfByCity.has(key) || srvcs > idtfByCity.get(key).srvcs) {
        idtfByCity.set(key, entry);
      }
      if (!idtfByState.has(state)) idtfByState.set(state, []);
      idtfByState.get(state).push(entry);
    }

    const commHosps = await fetchDoltCommercialForCode(img.cpt, img.minHospRate, img.maxHospRate);
    for (const hosp of commHosps) {
      let idtf = idtfByCity.get(hosp.cityState);
      let sameCity = true;
      if (!idtf) {
        const list = idtfByState.get(hosp.state);
        if (!list || list.length === 0) continue;
        const sorted = [...list].sort((a, b) => a.allowed - b.allowed);
        idtf = sorted[Math.floor(sorted.length / 2)];
        sameCity = false;
      }
      const ratio = hosp.price / idtf.allowed;
      if (ratio >= 3.2 && ratio <= 16.0 && hosp.price - idtf.allowed >= 500) {
        imagingCandidates.push({
          img,
          idtf,
          hosp,
          sameCity,
          ratio,
          gap: hosp.price - idtf.allowed,
          score: (sameCity ? 45 : 0) + ratio * 10 + Math.log10(hosp.price - idtf.allowed) * 5,
        });
      }
    }
    console.log(`  IDTF CPT ${img.cpt} (${img.shortName}): ${idtfByCity.size} IDTF cities | cum=${imagingCandidates.length}`);
  });

  console.log('4/4 Fetching CY 2024 CMS Independent Private Practice (Place=O) Medicare Allowed vs. HOPD...');
  const officeOppsCandidates = [];
  const officeCommCandidates = [];

  await mapConcurrent(OFFICE_HOPD_PAIRS, 4, async (cfg) => {
    const raw = await fetchJSON(
      `${CMS_PHYS_API}?filter[HCPCS_Cd]=${cfg.cpt}&filter[Place_Of_Srvc]=O&size=900`
    );
    const offByCity = new Map();
    const offByState = new Map();
    for (const r of Array.isArray(raw) ? raw : []) {
      if (!cfg.allowedSpecialties.includes(r.Rndrng_Prvdr_Type)) continue;
      const city = cleanCity(r.Rndrng_Prvdr_City);
      const state = String(r.Rndrng_Prvdr_State_Abrvtn || '').trim().toUpperCase();
      if (!city || !/^[A-Z]{2}$/.test(state)) continue;
      const srvcs = Number(r.Tot_Srvcs);
      const allowed = Math.round(Number(r.Avg_Mdcr_Alowd_Amt));
      const paid = Math.round(Number(r.Avg_Mdcr_Pymt_Amt));
      if (srvcs < 15 || allowed < cfg.minOfficeAllowed || paid < 50) continue;
      const key = `${city}, ${state}`;
      const entry = { city, state, cityState: key, srvcs, allowed, paid };
      if (!offByCity.has(key) || srvcs > offByCity.get(key).srvcs) {
        offByCity.set(key, entry);
      }
      if (!offByState.has(state)) offByState.set(state, []);
      offByState.get(state).push(entry);
    }

    if (cfg.mode === 'opps') {
      const oppsObj = oppsByApc.get(cfg.apc) || { byCity: new Map() };
      for (const [cityState, off] of offByCity.entries()) {
        const hopds = oppsObj.byCity.get(cityState);
        if (!hopds || hopds.length === 0) continue;
        const hopd = [...hopds].sort((a, b) => b.allowed - a.allowed)[0];
        const ratio = hopd.allowed / off.allowed;
        if (ratio >= 2.2 && ratio <= 9.5 && hopd.allowed - off.allowed >= 400) {
          officeOppsCandidates.push({
            cfg,
            off,
            hopd,
            ratio,
            gap: hopd.allowed - off.allowed,
            score: 40 + ratio * 15 + Math.log10(off.srvcs) * 4,
          });
        }
      }
    } else {
      const commHosps = await fetchDoltCommercialForCode(cfg.cpt, cfg.minHospRate, cfg.maxHospRate);
      for (const hosp of commHosps) {
        let off = offByCity.get(hosp.cityState);
        let sameCity = true;
        if (!off) {
          const list = offByState.get(hosp.state);
          if (!list || list.length === 0) continue;
          const sorted = [...list].sort((a, b) => a.allowed - b.allowed);
          off = sorted[Math.floor(sorted.length / 2)];
          sameCity = false;
        }
        const ratio = hosp.price / off.allowed;
        if (ratio >= 3.0 && ratio <= 16.0 && hosp.price - off.allowed >= 350) {
          officeCommCandidates.push({
            cfg,
            off,
            hosp,
            sameCity,
            ratio,
            gap: hosp.price - off.allowed,
            score: (sameCity ? 45 : 0) + ratio * 10 + Math.log10(hosp.price - off.allowed) * 4,
          });
        }
      }
    }
    console.log(
      `  Office CPT ${cfg.cpt} (${cfg.shortName}): ${offByCity.size} cities | cum: opps=${officeOppsCandidates.length} comm=${officeCommCandidates.length}`
    );
  });

  // =========================================================================
  // Curate Exactly 50 Diverse, 100% Real-Money Site-of-Service Scenarios
  // =========================================================================
  const rounds = [];
  const usedIds = new Set();
  const usedFeeKeys = new Set();
  const cityCount = new Map();
  const stateCount = new Map();
  const procCount = new Map();
  const inc = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  const cnt = (m, k) => m.get(k) || 0;

  // --- 1A. 15 Physician-Owned ASC vs. HOPD (Same-City Medicare Allowed) ---
  ascMedicareCandidates.sort((a, b) => b.score - a.score);
  let ascMdcrPicked = 0;
  for (const pass of [
    { maxCity: 1, maxState: 1, maxProc: 2 },
    { maxCity: 1, maxState: 2, maxProc: 3 },
    { maxCity: 2, maxState: 3, maxProc: 4 },
  ]) {
    if (ascMdcrPicked >= 15) break;
    for (const c of ascMedicareCandidates) {
      if (ascMdcrPicked >= 15) break;
      if (cnt(cityCount, c.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.state) >= pass.maxState) continue;
      if (cnt(procCount, c.pair.procedure) >= pass.maxProc) continue;
      const feeKey = `asc-mdcr|${c.pair.cpt}|${c.asc.allowed}|${c.hopd.allowed}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-asc-medicare-${c.city}-${c.state}-${c.pair.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.asc.allowed;
      const targetPrice = c.hopd.allowed;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const hopdProse = withArticle(c.hopd.hopdLabel.toLowerCase().replace(/dept\./g, 'department'));

      const prices = [];
      if (c.asc.paid < anchorPrice - 80) {
        prices.push({
          label: 'ASC Medicare Share',
          sublabel: `Federal share excl. 20% copay (${c.city})`,
          amount: c.asc.paid,
          role: 'benchmark',
        });
      }
      prices.push({
        label: 'Physician-Owned ASC (Medicare Allowed)',
        sublabel: `CY 2024 total Medicare allowed rate (${c.city})`,
        amount: anchorPrice,
        role: 'benchmark',
      });
      prices.push({
        label: `${c.hopd.hopdLabel} (Medicare Allowed)`,
        sublabel: `CY 2024 total Medicare OPPS allowed rate (${c.city})`,
        amount: targetPrice,
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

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
        headlineStat: `${ratioStr}× Medicare payment at hospital outpatient`,
        summary: `In ${c.cityState}, Medicare allows ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.pair.procedure))} at a physician-owned ASC versus ${fmtUSD(targetPrice)} at ${hopdProse} in the same city.`,
        promptTitle: `Surgery Center vs. Hospital Outpatient in ${c.city}`,
        promptQuestion: `In ${c.cityState}, Medicare allows an average total facility payment of ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.pair.procedure))} (CPT ${c.pair.cpt}) at a physician-owned ambulatory surgery center. What does Medicare allow for the exact same procedure across town at ${hopdProse}?`,
        revealTitle: `Medicare Pays ${ratioStr}× More at the Hospital (${gapStr} Extra)`,
        anchorLabel: 'Physician-Owned ASC (Medicare)',
        anchorPrice,
        targetLabel: `${c.hopd.hopdLabel} (Medicare)`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `Even under Medicare's regulated rates in ${c.cityState}, ${hopdProse} receives ${fmtUSD(targetPrice)} versus ${fmtUSD(anchorPrice)} at a physician-owned ASC — ${ratioStr}× (${gapStr} more) for the same outpatient procedure.`,
        source: {
          publication: 'CMS — Centers for Medicare & Medicaid Services',
          title: 'Medicare Physician & Other Practitioners (ASC) & Outpatient Hospitals (CY 2024)',
          year: '2024',
          note: `Official CY 2024 CMS ASC & OPPS public datasets comparing Medicare allowed facility payments in ${c.cityState} for CPT ${c.pair.cpt} / APC ${c.pair.apc}; facilities anonymized by type.`,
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
      ascMdcrPicked++;
    }
  }
  console.log(`  Picked ${ascMdcrPicked} ASC vs. HOPD (Same-City Medicare Allowed) scenarios.`);

  // --- 1B. 10 Physician-Owned ASC (Medicare Allowed) vs. HOPD (Commercial Negotiated MRF) ---
  ascCommCandidates.sort((a, b) => b.score - a.score);
  let ascCommPicked = 0;
  for (const pass of [
    { maxCity: 1, maxState: 2, maxProc: 3 },
    { maxCity: 2, maxState: 4, maxProc: 4 },
    { maxCity: 3, maxState: 6, maxProc: 6 },
  ]) {
    if (ascCommPicked >= 10) break;
    for (const c of ascCommCandidates) {
      if (ascCommPicked >= 10) break;
      if (cnt(cityCount, c.hosp.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.hosp.state) >= pass.maxState + 1) continue;
      if (cnt(procCount, c.pair.procedure) >= pass.maxProc + 1) continue;
      const feeKey = `asc-comm|${c.pair.cpt}|${c.asc.allowed}|${c.hosp.price}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-asc-comm-${c.hosp.city}-${c.hosp.state}-${c.pair.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.asc.allowed;
      const targetPrice = c.hosp.price;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const hopdProse = withArticle(c.hosp.hopdLabel.toLowerCase().replace(/dept\./g, 'department'));
      const locPhrase = c.sameCity
        ? `In ${c.hosp.cityState}`
        : `In ${c.hosp.state} (${c.asc.city} vs. ${c.hosp.city})`;

      const prices = [
        {
          label: 'Physician-Owned ASC (Medicare Allowed)',
          sublabel: `CY 2024 CMS ASC allowed rate (${c.asc.city}, ${c.asc.state})`,
          amount: anchorPrice,
          role: 'benchmark',
        },
      ];
      if (c.hopdMdcr && c.hopdMdcr > anchorPrice + 200 && c.hopdMdcr < targetPrice - 300) {
        prices.push({
          label: `${c.hosp.hopdLabel} (Medicare Allowed)`,
          sublabel: `CY 2024 CMS OPPS allowed rate (${c.hosp.city})`,
          amount: c.hopdMdcr,
          role: 'benchmark',
        });
      }
      prices.push({
        label: `${c.hosp.hopdLabel} (${c.hosp.payer})`,
        sublabel: `Commercial in-network rate (${c.hosp.cityState})`,
        amount: targetPrice,
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: `Physician-Owned ASC vs. ${c.hosp.hopdLabel}`,
        city: c.hosp.cityState,
        procedure: c.pair.procedure,
        billingCode: `CPT ${c.pair.cpt}`,
        category: c.pair.category,
        neutralCategory: c.pair.neutralCategory,
        anomalyTag: 'Site of Service',
        headlineStat: `${ratioStr}× ASC Medicare rate via ${c.hosp.payer}`,
        summary: `${locPhrase}, Medicare pays a physician-owned ASC ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.pair.procedure))} (CPT ${c.pair.cpt}) while ${c.hosp.payer}'s negotiated rate at ${hopdProse} is ${fmtUSD(targetPrice)}.`,
        promptTitle: `${c.pair.shortName}: ASC vs. Hospital in ${c.hosp.city}`,
        promptQuestion: `${locPhrase}, Medicare's allowed facility payment for ${withArticle(formatProcInline(c.pair.procedure))} (CPT ${c.pair.cpt}) at a physician-owned ASC is ${fmtUSD(anchorPrice)}. What is ${c.hosp.payer}'s negotiated commercial rate for the exact same procedure at ${hopdProse}?`,
        revealTitle: `${c.hosp.payer} Pays Hospital ${ratioStr}× the ASC Medicare Rate`,
        anchorLabel: 'Physician-Owned ASC (Medicare)',
        anchorPrice,
        targetLabel: `${c.hosp.hopdLabel} (${c.hosp.payer})`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `A physician-owned ASC receives ${fmtUSD(anchorPrice)} under Medicare — yet ${c.hosp.payer}'s negotiated rate at ${hopdProse} in ${c.hosp.cityState} is ${fmtUSD(targetPrice)}, ${ratioStr}× (${gapStr} more) for CPT ${c.pair.cpt}.`,
        source: {
          publication: 'CMS ASC Data (CY 2024) & Hospital Price Transparency MRF',
          title: 'CMS Medicare ASC Allowed Rate (CY 2024) vs. Hospital Outpatient MRF',
          year: '2024',
          note: `Combines official CY 2024 CMS ASC allowed payment (${c.asc.cityState}) with hospital outpatient MRF commercial rate (${c.hosp.cityState}) for CPT ${c.pair.cpt}; facilities anonymized by type.`,
          url: DOLTHUB_URL,
        },
      };

      validateRound(round);
      rounds.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, c.hosp.cityState);
      inc(stateCount, c.hosp.state);
      inc(procCount, c.pair.procedure);
      ascCommPicked++;
    }
  }
  console.log(`  Picked ${ascCommPicked} ASC vs. HOPD (Commercial MRF) scenarios.`);

  // --- 2. 13 Independent Imaging Center (IDTF Medicare Allowed) vs. HOPD Commercial MRF ---
  imagingCandidates.sort((a, b) => b.score - a.score);
  let imagingPicked = 0;
  for (const pass of [
    { maxCity: 1, maxState: 2, maxProc: 2 },
    { maxCity: 2, maxState: 3, maxProc: 3 },
    { maxCity: 3, maxState: 5, maxProc: 5 },
  ]) {
    if (imagingPicked >= 13) break;
    for (const c of imagingCandidates) {
      if (imagingPicked >= 13) break;
      if (cnt(cityCount, c.hosp.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.hosp.state) >= pass.maxState + 1) continue;
      if (cnt(procCount, c.img.procedure) >= pass.maxProc) continue;
      const feeKey = `img|${c.img.cpt}|${c.idtf.allowed}|${c.hosp.price}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-imaging-${c.hosp.city}-${c.hosp.state}-${c.img.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.idtf.allowed;
      const targetPrice = c.hosp.price;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const hopdProse = withArticle(c.hosp.hopdLabel.toLowerCase().replace(/dept\./g, 'department'));
      const locPhrase = c.sameCity
        ? `In ${c.hosp.cityState}`
        : `In ${c.hosp.state} (${c.idtf.city} vs. ${c.hosp.city})`;

      const prices = [];
      if (c.idtf.paid < anchorPrice - 25) {
        prices.push({
          label: 'Independent Imaging (Medicare Share)',
          sublabel: `Federal share excl. 20% copay (${c.idtf.city})`,
          amount: c.idtf.paid,
          role: 'benchmark',
        });
      }
      prices.push({
        label: 'Independent Imaging (Medicare Allowed)',
        sublabel: `CY 2024 total CMS IDTF allowed rate (${c.idtf.city}, ${c.idtf.state})`,
        amount: anchorPrice,
        role: 'benchmark',
      });
      prices.push({
        label: `${c.hosp.hopdLabel} (${c.hosp.payer})`,
        sublabel: `Commercial in-network rate (${c.hosp.cityState})`,
        amount: targetPrice,
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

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
        headlineStat: `${ratioStr}× independent imaging Medicare rate`,
        summary: `${locPhrase}, Medicare pays a freestanding independent imaging center ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.img.procedure))} (CPT ${c.img.cpt}) while ${c.hosp.payer}'s negotiated rate at ${hopdProse} is ${fmtUSD(targetPrice)}.`,
        promptTitle: `Independent Imaging vs. Hospital ${c.img.shortName} in ${c.hosp.city}`,
        promptQuestion: `${locPhrase}, Medicare's total allowed rate at a freestanding independent imaging center for ${withArticle(formatProcInline(c.img.procedure))} (CPT ${c.img.cpt}) is ${fmtUSD(anchorPrice)}. What is ${c.hosp.payer}'s negotiated commercial rate for the exact same scan at ${hopdProse}?`,
        revealTitle: `${c.hosp.payer} Pays Hospital ${ratioStr}× the Imaging Center Rate`,
        anchorLabel: 'Independent Imaging (Medicare)',
        anchorPrice,
        targetLabel: `${c.hosp.hopdLabel} (${c.hosp.payer})`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `A freestanding imaging center accepts ${fmtUSD(anchorPrice)} total under Medicare — yet ${c.hosp.payer} pays ${hopdProse} ${fmtUSD(targetPrice)} (${ratioStr}× / ${gapStr} more) for the exact same CPT ${c.img.cpt} scan.`,
        source: {
          publication: 'CMS IDTF (CY 2024) & Hospital Price Transparency MRF',
          title: 'CMS Medicare IDTF Allowed Rate (CY 2024) vs. Hospital Outpatient MRF',
          year: '2024',
          note: `Combines official CY 2024 CMS IDTF allowed payment (${c.idtf.cityState}) with hospital outpatient MRF commercial rate (${c.hosp.cityState}) for CPT ${c.img.cpt}; facilities anonymized by type.`,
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

  // --- 3A. 6 Independent Private Practice vs. HOPD (Exact Same-City Medicare Allowed) ---
  officeOppsCandidates.sort((a, b) => b.score - a.score);
  let officeOppsPicked = 0;
  for (const pass of [
    { maxCity: 1, maxState: 2, maxProc: 2 },
    { maxCity: 2, maxState: 3, maxProc: 3 },
  ]) {
    if (officeOppsPicked >= 6) break;
    for (const c of officeOppsCandidates) {
      if (officeOppsPicked >= 6) break;
      if (cnt(cityCount, c.off.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.off.state) >= pass.maxState + 1) continue;
      if (cnt(procCount, c.cfg.procedure) >= pass.maxProc + 1) continue;
      const feeKey = `off-opps|${c.cfg.cpt}|${c.off.allowed}|${c.hopd.allowed}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-practice-mdcr-${c.off.city}-${c.off.state}-${c.cfg.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.off.allowed;
      const targetPrice = c.hopd.allowed;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const practiceRef = withArticle(c.cfg.practiceLabel.toLowerCase());
      const hopdProse = withArticle(c.hopd.hopdLabel.toLowerCase().replace(/dept\./g, 'department'));

      const prices = [];
      if (c.off.paid < anchorPrice - 25) {
        prices.push({
          label: 'Private Practice (Medicare Share)',
          sublabel: `Federal share excl. 20% copay (${c.off.city})`,
          amount: c.off.paid,
          role: 'benchmark',
        });
      }
      prices.push({
        label: `${c.cfg.practiceLabel} (Medicare Allowed)`,
        sublabel: `CY 2024 total Medicare office rate (${c.off.city})`,
        amount: anchorPrice,
        role: 'benchmark',
      });
      prices.push({
        label: `${c.hopd.hopdLabel} (Medicare Allowed)`,
        sublabel: `CY 2024 total Medicare OPPS rate (${c.off.city})`,
        amount: targetPrice,
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: `${c.cfg.practiceLabel} vs. ${c.hopd.hopdLabel}`,
        city: c.off.cityState,
        procedure: c.cfg.procedure,
        billingCode: `CPT ${c.cfg.cpt} / APC ${c.cfg.apc}`,
        category: c.cfg.category,
        neutralCategory: c.cfg.neutralCategory,
        anomalyTag: 'Site of Service',
        headlineStat: `${ratioStr}× Medicare office rate at hospital`,
        summary: `In ${c.off.cityState}, Medicare allows ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.cfg.procedure))} performed at ${practiceRef} versus ${fmtUSD(targetPrice)} at ${hopdProse} in the same city.`,
        promptTitle: `Private Practice vs. Hospital ${c.cfg.shortName} in ${c.off.city}`,
        promptQuestion: `In ${c.off.cityState}, Medicare's total allowed payment for ${withArticle(formatProcInline(c.cfg.procedure))} (CPT ${c.cfg.cpt}) performed in-office at ${practiceRef} is ${fmtUSD(anchorPrice)}. What does Medicare allow for the exact same procedure across town at ${hopdProse}?`,
        revealTitle: `Medicare Pays Hospital ${ratioStr}× the Private Office Rate (${gapStr} Extra)`,
        anchorLabel: `${c.cfg.practiceLabel} (Medicare)`,
        anchorPrice,
        targetLabel: `${c.hopd.hopdLabel} (Medicare)`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `Even under Medicare's own fee schedules in ${c.off.cityState}, moving ${withArticle(formatProcInline(c.cfg.procedure))} from ${practiceRef} (${fmtUSD(anchorPrice)}) to ${hopdProse} (${fmtUSD(targetPrice)}) multiplies the payment ${ratioStr}× (+${gapStr}).`,
        source: {
          publication: 'CMS — Centers for Medicare & Medicaid Services',
          title: 'Medicare Physician (Office) & Outpatient Hospitals (CY 2024)',
          year: '2024',
          note: `Official CY 2024 CMS Physician (Place of Service = Office) & OPPS public datasets comparing Medicare allowed payments in ${c.off.cityState} for CPT ${c.cfg.cpt} / APC ${c.cfg.apc}; providers anonymized by type.`,
          url: CMS_OUTPATIENT_URL,
        },
      };

      validateRound(round);
      rounds.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, c.off.cityState);
      inc(stateCount, c.off.state);
      inc(procCount, c.cfg.procedure);
      officeOppsPicked++;
    }
  }
  console.log(`  Picked ${officeOppsPicked} Private Practice vs. HOPD (Same-City Medicare Allowed) scenarios.`);

  // --- 3B. Fill to exactly 50 with Independent Private Practice (Medicare Allowed) vs. HOPD Commercial MRF ---
  officeCommCandidates.sort((a, b) => b.score - a.score);
  const TARGET_TOTAL = 50;
  let officeCommPicked = 0;
  for (const pass of [
    { maxCity: 1, maxState: 2, maxProc: 3 },
    { maxCity: 2, maxState: 4, maxProc: 5 },
    { maxCity: 3, maxState: 6, maxProc: 8 },
  ]) {
    if (rounds.length >= TARGET_TOTAL) break;
    for (const c of officeCommCandidates) {
      if (rounds.length >= TARGET_TOTAL) break;
      if (cnt(cityCount, c.hosp.cityState) >= pass.maxCity) continue;
      if (cnt(stateCount, c.hosp.state) >= pass.maxState + 1) continue;
      if (cnt(procCount, c.cfg.procedure) >= pass.maxProc + 1) continue;
      const feeKey = `off-comm|${c.cfg.cpt}|${c.off.allowed}|${c.hosp.price}`;
      if (usedFeeKeys.has(feeKey)) continue;

      const idBase = slugify(`sos-practice-comm-${c.hosp.city}-${c.hosp.state}-${c.cfg.shortName}`);
      let id = idBase;
      let s = 2;
      while (usedIds.has(id)) id = `${idBase}-${s++}`;

      const anchorPrice = c.off.allowed;
      const targetPrice = c.hosp.price;
      const ratioStr = (targetPrice / anchorPrice).toFixed(1);
      const gapStr = fmtUSD(targetPrice - anchorPrice);
      const practiceRef = withArticle(c.cfg.practiceLabel.toLowerCase());
      const hopdProse = withArticle(c.hosp.hopdLabel.toLowerCase().replace(/dept\./g, 'department'));
      const locPhrase = c.sameCity
        ? `In ${c.hosp.cityState}`
        : `In ${c.hosp.state} (${c.off.city} vs. ${c.hosp.city})`;

      const prices = [];
      if (c.off.paid < anchorPrice - 20) {
        prices.push({
          label: 'Private Practice (Medicare Share)',
          sublabel: `Federal share excl. 20% copay (${c.off.city})`,
          amount: c.off.paid,
          role: 'benchmark',
        });
      }
      prices.push({
        label: `${c.cfg.practiceLabel} (Medicare Allowed)`,
        sublabel: `CY 2024 total Medicare office rate (${c.off.city}, ${c.off.state})`,
        amount: anchorPrice,
        role: 'benchmark',
      });
      prices.push({
        label: `${c.hosp.hopdLabel} (${c.hosp.payer})`,
        sublabel: `Commercial in-network rate (${c.hosp.cityState})`,
        amount: targetPrice,
        role: 'insurer',
      });
      prices.sort((a, b) => a.amount - b.amount);

      const round = {
        id,
        slug: id,
        roundNumber: 0,
        hospital: `${c.cfg.practiceLabel} vs. ${c.hosp.hopdLabel}`,
        city: c.hosp.cityState,
        procedure: c.cfg.procedure,
        billingCode: `CPT ${c.cfg.cpt}`,
        category: c.cfg.category,
        neutralCategory: c.cfg.neutralCategory,
        anomalyTag: 'Site of Service',
        headlineStat: `${ratioStr}× private office Medicare rate`,
        summary: `${locPhrase}, Medicare allows ${fmtUSD(anchorPrice)} for ${withArticle(formatProcInline(c.cfg.procedure))} (CPT ${c.cfg.cpt}) at ${practiceRef} while ${c.hosp.payer}'s negotiated rate at ${hopdProse} is ${fmtUSD(targetPrice)}.`,
        promptTitle: `Private Practice vs. Hospital ${c.cfg.shortName} in ${c.hosp.city}`,
        promptQuestion: `${locPhrase}, Medicare's total allowed payment for ${withArticle(formatProcInline(c.cfg.procedure))} (CPT ${c.cfg.cpt}) performed at ${practiceRef} is ${fmtUSD(anchorPrice)}. What is ${c.hosp.payer}'s negotiated commercial rate for the exact same code at ${hopdProse}?`,
        revealTitle: `${c.hosp.payer} Pays Hospital ${ratioStr}× the Private Office Rate`,
        anchorLabel: `${c.cfg.practiceLabel} (Medicare)`,
        anchorPrice,
        targetLabel: `${c.hosp.hopdLabel} (${c.hosp.payer})`,
        targetPrice,
        ...computeSlider(anchorPrice, targetPrice, id),
        prices,
        punchline: `${practiceRef.charAt(0).toUpperCase() + practiceRef.slice(1)} accepts ${fmtUSD(anchorPrice)} total under Medicare — yet ${c.hosp.payer}'s negotiated rate at ${hopdProse} in ${c.hosp.cityState} is ${fmtUSD(targetPrice)} (${ratioStr}× / ${gapStr} more) for CPT ${c.cfg.cpt}.`,
        source: {
          publication: 'CMS Physician Data (CY 2024) & Hospital Price Transparency MRF',
          title: 'CMS Medicare Physician Office Rate (CY 2024) vs. Hospital Outpatient MRF',
          year: '2024',
          note: `Combines official CY 2024 CMS Physician office allowed payment (${c.off.cityState}) with hospital outpatient MRF commercial rate (${c.hosp.cityState}) for CPT ${c.cfg.cpt}; providers anonymized by type.`,
          url: DOLTHUB_URL,
        },
      };

      validateRound(round);
      rounds.push(round);
      usedIds.add(id);
      usedFeeKeys.add(feeKey);
      inc(cityCount, c.hosp.cityState);
      inc(stateCount, c.hosp.state);
      inc(procCount, c.cfg.procedure);
      officeCommPicked++;
    }
  }
  console.log(`  Picked ${officeCommPicked} Private Practice vs. HOPD (Commercial MRF) scenarios.`);

  rounds.forEach((r, idx) => {
    r.roundNumber = idx + 104;
    validateRound(r);
  });

  const uniqueCities = new Set(rounds.map((r) => r.city));
  const uniqueStates = new Set(rounds.map((r) => r.city.split(', ')[1]));
  const uniqueProcs = new Set(rounds.map((r) => r.procedure));
  const catCounts = {};
  for (const r of rounds) catCounts[r.neutralCategory] = (catCounts[r.neutralCategory] || 0) + 1;

  const tsContent = `// AUTO-GENERATED by scripts/fetch_site_of_service_cases.mjs from live official public APIs:
//   - CMS Medicare Physician & Other Practitioners - by Provider and Service (CY 2024 — actual allowed/paid rates ONLY)
//   - CMS Medicare Outpatient Hospitals - by Provider and Service (CY 2024 OPPS — actual allowed/paid rates ONLY)
//   - CMS Hospital Price Transparency MRF filings (via DoltHub public archive — commercial negotiated rates ONLY)
//   ZERO chargemaster, gross, billed, or list charges anywhere.
//   All facilities and providers are strictly anonymized by facility category.
//
// Generated: ${new Date().toISOString()}
// Total verified real-money Site-of-Service scenarios: ${rounds.length}
// Cities: ${uniqueCities.size} | States: ${uniqueStates.size} | Procedures: ${uniqueProcs.size}

import type { GameRound } from './cases';

export const SITE_OF_SERVICE_ROUNDS: GameRound[] = ${JSON.stringify(rounds, null, 2)};
`;

  await fs.writeFile(OUTPUT_PATH, tsContent, 'utf8');
  console.log('\n=== REAL-MONEY SITE-OF-SERVICE GENERATION COMPLETE ===');
  console.log(`Written: ${OUTPUT_PATH}`);
  console.log(`Total scenarios: ${rounds.length}`);
  console.log(`Unique cities: ${uniqueCities.size} | Unique states: ${uniqueStates.size} | Unique procedures: ${uniqueProcs.size}`);
  console.log('Buckets:', {
    ascMedicareAllowed: ascMdcrPicked,
    ascCommercialMrf: ascCommPicked,
    independentImaging: imagingPicked,
    officeMedicareAllowed: officeOppsPicked,
    officeCommercialMrf: officeCommPicked,
  });
  console.log('By neutralCategory:', catCounts);
}

main().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
