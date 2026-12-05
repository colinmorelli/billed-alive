import type { AccuracyEmoji, FinalReport, RoundResult } from './scoring';
import { formatUSD } from './scoring';

const CANVAS_WIDTH = 1080;
const CANVAS_HEIGHT = 1350;

const COLORS = {
  paper: '#FAF8F4',
  surface: '#FFFFFF',
  rule: '#E5E0D5',
  ruleLight: '#EFECE6',
  ruleDash: '#C8C0B2',
  ink: '#141413',
  muted: '#5C5852',
  subtle: '#78716C',
  red: '#C92A2A',
  redDark: '#8F1D1D',
  redTint: 'rgba(201, 42, 42, 0.045)',
  emerald: '#1B7F5C',
  amber: '#D97706',
  orange: '#EA580C',
};

const FONT_SERIF = 'Georgia, "Newsreader", "Times New Roman", serif';
const FONT_SANS =
  '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const FONT_MONO =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

export function formatStatementDate(date: Date = new Date()): string {
  const months = [
    'JAN',
    'FEB',
    'MAR',
    'APR',
    'MAY',
    'JUN',
    'JUL',
    'AUG',
    'SEP',
    'OCT',
    'NOV',
    'DEC',
  ];
  const month = months[date.getMonth()] ?? 'JAN';
  const day = String(date.getDate()).padStart(2, '0');
  const year = date.getFullYear();
  return `${month} ${day}, ${year}`;
}

export function buildStatementRef(
  results: RoundResult[],
  report: FinalReport
): string {
  const seedStr = [
    report.tier.stampCode,
    Math.round(report.totalDollarMiss),
    results.map((r) => `${r.roundNumber}:${Math.round(r.guess)}`).join('|'),
  ].join('#');

  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const code = (Math.abs(hash) % 9000 + 1000).toString();
  return `EOB-${code}-${results.length}R`;
}

export function generateBarcodeBars(seed: string): number[] {
  let state = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    state ^= seed.charCodeAt(i);
    state = Math.imul(state, 0x01000193);
  }

  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };

  // Start guard bars, alternating bar/space widths, end guard bars
  const pattern: number[] = [2, 1, 1, 2, 1, 1];
  for (let i = 0; i < 66; i += 1) {
    const r = next();
    const width = r < 0.48 ? 1 : r < 0.8 ? 2 : r < 0.94 ? 3 : 4;
    pattern.push(width);
  }
  pattern.push(1, 1, 2, 1, 2);
  return pattern;
}

export function getAccuracyColor(emoji: AccuracyEmoji): string {
  switch (emoji) {
    case '🟩':
      return COLORS.emerald;
    case '🟨':
      return COLORS.amber;
    case '🟧':
      return COLORS.orange;
    case '🟥':
    default:
      return COLORS.red;
  }
}

export function formatDirectionSummary(
  results: RoundResult[],
  report: FinalReport
): string {
  const total = results.length;
  if (total === 0) {
    return 'No medical billing cases recorded.';
  }
  if (report.underestimatedCount === total) {
    return `You underestimated prices on all ${total} of ${total} cases.`;
  }
  if (report.underestimatedCount === 0) {
    return `You overestimated prices on all ${total} of ${total} cases.`;
  }
  return `You underestimated prices on ${report.underestimatedCount} of ${total} cases.`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function traceSerratedReceiptPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  toothCount: number,
  toothHeight: number
): void {
  const toothWidth = width / toothCount;
  const topBase = y + toothHeight;
  const bottomBase = y + height - toothHeight;

  ctx.beginPath();
  ctx.moveTo(x, topBase);

  // Top jagged teeth (left -> right)
  for (let i = 0; i < toothCount; i += 1) {
    const midX = x + i * toothWidth + toothWidth / 2;
    const endX = x + (i + 1) * toothWidth;
    ctx.lineTo(midX, y);
    ctx.lineTo(endX, topBase);
  }

  // Right vertical edge
  ctx.lineTo(x + width, bottomBase);

  // Bottom jagged teeth (right -> left)
  for (let i = toothCount - 1; i >= 0; i -= 1) {
    const midX = x + i * toothWidth + toothWidth / 2;
    const startX = x + i * toothWidth;
    ctx.lineTo(midX, y + height);
    ctx.lineTo(startX, bottomBase);
  }

  // Left vertical edge
  ctx.closePath();
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number,
  align: 'left' | 'center' | 'right' = 'left'
): void {
  if (!text) return;
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) +
    letterSpacing * Math.max(0, chars.length - 1);

  let cursorX = x;
  if (align === 'center') {
    cursorX = x - totalWidth / 2;
  } else if (align === 'right') {
    cursorX = x - totalWidth;
  }

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + letterSpacing;
  }
  ctx.textAlign = prevAlign;
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) {
    return text;
  }
  const ellipsis = '…';
  let trimmed = text;
  while (
    trimmed.length > 1 &&
    ctx.measureText(trimmed + ellipsis).width > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed.trimEnd() + ellipsis;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const candidate = current ? `${current} ${words[i]}` : words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
      }
      current = words[i];
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].join(' ');
        lines.push(truncateText(ctx, rest, maxWidth));
        return lines;
      }
    }
  }

  if (current) {
    lines.push(truncateText(ctx, current, maxWidth));
  }
  return lines.slice(0, maxLines);
}

function drawArchivalPaperTexture(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = COLORS.paper;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle deterministic paper grain speckles
  let seed = 42197;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 650; i += 1) {
    const px = Math.floor(rand() * CANVAS_WIDTH);
    const py = Math.floor(rand() * CANVAS_HEIGHT);
    const alpha = 0.025 + rand() * 0.03;
    ctx.fillStyle = `rgba(92, 88, 82, ${alpha.toFixed(3)})`;
    ctx.fillRect(px, py, 2, 2);
  }
}

export function renderReceiptCanvas(
  results: RoundResult[],
  report: FinalReport
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return canvas;
  }

  const refCode = buildStatementRef(results, report);
  const dateLabel = formatStatementDate();

  // 1. Warm archival backdrop
  drawArchivalPaperTexture(ctx);

  // 2. Centered serrated receipt slip with realistic drop shadow
  const slipX = 76;
  const slipY = 56;
  const slipW = 928;
  const slipH = 1238;
  const toothCount = 32;
  const toothHeight = 13;

  ctx.save();
  ctx.shadowColor = 'rgba(20, 20, 19, 0.11)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 14;
  traceSerratedReceiptPath(ctx, slipX, slipY, slipW, slipH, toothCount, toothHeight);
  ctx.fillStyle = COLORS.surface;
  ctx.fill();
  ctx.restore();

  // Crisp hairline perimeter around serrated edges
  traceSerratedReceiptPath(ctx, slipX, slipY, slipW, slipH, toothCount, toothHeight);
  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerX = 132;
  const innerRight = 948;
  const centerX = CANVAS_WIDTH / 2;

  // 3. Top Header
  ctx.fillStyle = COLORS.red;
  ctx.font = `700 15px ${FONT_MONO}`;
  drawTrackedText(
    ctx,
    'EXPLANATION OF SHOCK  ·  NOT A BILL',
    centerX,
    112,
    2.6,
    'center'
  );

  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 54px ${FONT_SERIF}`;
  ctx.textAlign = 'center';
  ctx.fillText('Billed Alive', centerX, 170);

  ctx.fillStyle = COLORS.muted;
  ctx.font = `500 14px ${FONT_MONO}`;
  drawTrackedText(
    ctx,
    'U.S. HEALTHCARE PRICE TRANSPARENCY AUDIT',
    centerX,
    200,
    2.2,
    'center'
  );

  // Double editorial divider
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, 222);
  ctx.lineTo(innerRight, 222);
  ctx.stroke();

  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, 228);
  ctx.lineTo(innerRight, 228);
  ctx.stroke();

  // Metadata strip
  ctx.fillStyle = COLORS.muted;
  ctx.font = `500 14px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(`DATE: ${dateLabel}`, innerX, 254);
  ctx.textAlign = 'center';
  ctx.fillText(
    `CASES AUDITED: ${String(results.length).padStart(2, '0')}`,
    centerX,
    254
  );
  ctx.textAlign = 'right';
  ctx.fillText(`REF: ${refCode}`, innerRight, 254);

  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, 270);
  ctx.lineTo(innerRight, 270);
  ctx.stroke();

  // 4. Itemized 5-Round Billing Ledger
  const colEstX = 620;
  const colRealX = 768;
  const colMissX = 918;
  const pipX = 930;

  ctx.fillStyle = COLORS.muted;
  ctx.font = `700 13px ${FONT_MONO}`;
  drawTrackedText(ctx, 'CASE / PROCEDURE', innerX, 300, 1.4, 'left');
  drawTrackedText(ctx, 'YOUR EST', colEstX, 300, 1.1, 'right');
  drawTrackedText(ctx, 'REAL RATE', colRealX, 300, 1.1, 'right');
  drawTrackedText(ctx, 'MISS', colMissX, 300, 1.1, 'right');

  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = COLORS.ruleDash;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(innerX, 314);
  ctx.lineTo(innerRight, 314);
  ctx.stroke();
  ctx.restore();

  const displayedResults = results.slice(0, 5);
  const ledgerTopY = 326;
  const ledgerHeight = 435;
  const rowStep =
    displayedResults.length > 0
      ? Math.min(87, Math.floor(ledgerHeight / displayedResults.length))
      : 87;

  displayedResults.forEach((item, index) => {
    const rowY = ledgerTopY + index * rowStep;
    const line1Y = rowY + 30;
    const line2Y = rowY + 58;
    const accentColor = getAccuracyColor(item.emoji);

    // Round number pill
    drawRoundedRect(ctx, innerX, rowY + 11, 32, 24, 4);
    ctx.fillStyle = COLORS.paper;
    ctx.fill();
    ctx.strokeStyle = COLORS.rule;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = COLORS.muted;
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      String(item.roundNumber).padStart(2, '0'),
      innerX + 16,
      rowY + 28
    );

    // Format & measure tabular figures first so procedure/hospital truncation never overlaps
    const estText = formatUSD(item.guess);
    const realText = formatUSD(item.actual);
    const missText = formatUSD(item.dollarMiss);

    const colGapLimit = 132;
    let numFontSize = 19;
    ctx.font = `700 ${numFontSize}px ${FONT_MONO}`;
    while (
      numFontSize > 13.5 &&
      (ctx.measureText(estText).width > colGapLimit ||
        ctx.measureText(realText).width > colGapLimit ||
        ctx.measureText(missText).width > colGapLimit)
    ) {
      numFontSize -= 0.5;
      ctx.font = `700 ${numFontSize}px ${FONT_MONO}`;
    }

    ctx.font = `500 ${numFontSize}px ${FONT_MONO}`;
    const estWidth = ctx.measureText(estText).width;
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = 'right';
    ctx.fillText(estText, colEstX, line1Y);

    ctx.font = `700 ${numFontSize}px ${FONT_MONO}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(realText, colRealX, line1Y);

    ctx.font = `700 ${numFontSize}px ${FONT_MONO}`;
    ctx.fillStyle = accentColor;
    ctx.fillText(missText, colMissX, line1Y);

    // Procedure name (dynamically truncated against actual YOUR EST width)
    const procX = innerX + 42;
    const maxProcWidth = Math.max(180, colEstX - estWidth - 22 - procX);
    ctx.fillStyle = COLORS.ink;
    ctx.font = `600 19.5px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    const procLabel = truncateText(ctx, item.procedure, maxProcWidth);
    ctx.fillText(procLabel, procX, line1Y);

    // Crisp colored rounded square accuracy pip (OS-independent, no emoji font quirks)
    drawRoundedRect(ctx, pipX, rowY + 14, 18, 18, 4);
    ctx.fillStyle = accentColor;
    ctx.fill();

    // Direction/error % on line 2 (measure first so hospital subline never collides)
    const pctRounded = Math.round(Math.abs(item.percentError));
    const dirNote =
      item.signedDiff < 0
        ? `↓ ${pctRounded}% low`
        : item.signedDiff > 0
          ? `↑ ${pctRounded}% high`
          : 'exact';
    ctx.fillStyle = COLORS.subtle;
    ctx.font = `500 13px ${FONT_MONO}`;
    const dirWidth = ctx.measureText(dirNote).width;
    ctx.textAlign = 'right';
    ctx.fillText(dirNote, colMissX, line2Y);

    // Subline: Hospital & Target Label (dynamically truncated against dirNote)
    const sublineText = item.targetLabel
      ? `${item.hospital} · ${item.targetLabel}`
      : item.hospital;
    const maxSublineWidth = Math.max(220, colMissX - dirWidth - 24 - procX);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 15px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(truncateText(ctx, sublineText, maxSublineWidth), procX, line2Y);

    if (index < displayedResults.length - 1) {
      ctx.strokeStyle = COLORS.ruleLight;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(innerX, rowY + rowStep - 6);
      ctx.lineTo(innerRight, rowY + rowStep - 6);
      ctx.stroke();
    }
  });

  // 5. Perforated Divider with Semi-Circular Ticket Notches
  const perfY = 774;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = COLORS.ruleDash;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(slipX + 18, perfY);
  ctx.lineTo(slipX + slipW - 18, perfY);
  ctx.stroke();
  ctx.restore();

  // Left & right punch cutouts matching archival backdrop
  ctx.fillStyle = COLORS.paper;
  ctx.beginPath();
  ctx.arc(slipX, perfY, 13, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = COLORS.paper;
  ctx.beginPath();
  ctx.arc(slipX + slipW, perfY, 13, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 6. Total Dollar Miss (Left) + Angled Stamped Patient Tier Badge (Right)
  ctx.fillStyle = COLORS.muted;
  ctx.font = `700 14px ${FONT_MONO}`;
  drawTrackedText(ctx, 'TOTAL DOLLAR MISS', innerX, 822, 2.0, 'left');

  const totalText = formatUSD(report.totalDollarMiss);
  let heroFontSize = 68;
  ctx.font = `700 ${heroFontSize}px ${FONT_MONO}`;
  while (ctx.measureText(totalText).width > 455 && heroFontSize > 34) {
    heroFontSize -= 2;
    ctx.font = `700 ${heroFontSize}px ${FONT_MONO}`;
  }
  ctx.fillStyle = COLORS.red;
  ctx.textAlign = 'left';
  ctx.fillText(totalText, innerX, 896);

  // Direction & bias note
  ctx.fillStyle = COLORS.ink;
  ctx.font = `500 18px ${FONT_SANS}`;
  const directionLines = wrapText(
    ctx,
    formatDirectionSummary(results, report),
    455,
    2
  );
  directionLines.forEach((line, idx) => {
    ctx.fillText(line, innerX, 934 + idx * 24);
  });

  // Visual Accuracy Color Block Strip (crisp rounded squares)
  const blockStartY = 984;
  const blockSize = 34;
  const blockGap = 10;
  displayedResults.forEach((item, idx) => {
    const bx = innerX + idx * (blockSize + blockGap);
    const fill = getAccuracyColor(item.emoji);
    drawRoundedRect(ctx, bx, blockStartY, blockSize, blockSize, 7);
    ctx.fillStyle = fill;
    ctx.fill();

    ctx.fillStyle = COLORS.surface;
    ctx.font = `700 14px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      String(item.roundNumber),
      bx + blockSize / 2,
      blockStartY + 22
    );
  });

  const avgTextX =
    innerX + displayedResults.length * (blockSize + blockGap) + 8;
  ctx.fillStyle = COLORS.muted;
  ctx.font = `600 14px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    `AVG MISS ${Math.round(report.averagePercentError)}%`,
    avgTextX,
    blockStartY + 22
  );

  // Angled Red Rubber Stamp (Right)
  const stampCenterX = 790;
  const stampCenterY = 918;
  const stampW = 304;
  const stampH = 190;

  ctx.save();
  ctx.translate(stampCenterX, stampCenterY);
  ctx.rotate((-5 * Math.PI) / 180);

  // Stamp outer body
  drawRoundedRect(ctx, -stampW / 2, -stampH / 2, stampW, stampH, 8);
  ctx.fillStyle = COLORS.redTint;
  ctx.fill();
  ctx.strokeStyle = COLORS.red;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Inner double-ring border
  drawRoundedRect(
    ctx,
    -stampW / 2 + 7,
    -stampH / 2 + 7,
    stampW - 14,
    stampH - 14,
    5
  );
  ctx.strokeStyle = 'rgba(201, 42, 42, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Stamp micro-code (auto-fit so long stamp codes like "AUDIT TIER 05 // OUT-OF-NETWORK" stay inside box)
  const stampCodeUpper = report.tier.stampCode.toUpperCase();
  ctx.fillStyle = COLORS.red;
  let stampCodeFont = 11.5;
  ctx.font = `700 ${stampCodeFont}px ${FONT_MONO}`;
  const maxStampCodeW = stampW - 32;
  while (
    ctx.measureText(stampCodeUpper).width +
      Math.max(0, stampCodeUpper.length - 1) * 1.1 >
      maxStampCodeW &&
    stampCodeFont > 9
  ) {
    stampCodeFont -= 0.5;
    ctx.font = `700 ${stampCodeFont}px ${FONT_MONO}`;
  }
  drawTrackedText(
    ctx,
    truncateText(ctx, stampCodeUpper, maxStampCodeW),
    0,
    -stampH / 2 + 34,
    1.1,
    'center'
  );

  // Tier Title
  ctx.font = `700 24px ${FONT_SERIF}`;
  ctx.fillStyle = COLORS.red;
  ctx.textAlign = 'center';
  const titleLines = wrapText(ctx, report.tier.title, stampW - 36, 2);
  const titleStartY = titleLines.length === 1 ? -14 : -24;
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 0, titleStartY + idx * 27);
  });

  // Short horizontal divider inside stamp
  const stampDividerY = titleLines.length === 1 ? 6 : 16;
  ctx.strokeStyle = 'rgba(201, 42, 42, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-stampW / 2 + 28, stampDividerY);
  ctx.lineTo(stampW / 2 - 28, stampDividerY);
  ctx.stroke();

  // Tier Summary
  ctx.font = `500 13.5px ${FONT_SANS}`;
  ctx.fillStyle = COLORS.redDark;
  const summaryLines = wrapText(ctx, report.tier.summary, stampW - 38, 3);
  summaryLines.forEach((line, idx) => {
    ctx.fillText(line, 0, stampDividerY + 22 + idx * 18);
  });

  ctx.restore();

  // 7. Bottom Hairline, Procedural Barcode & Citation Footer
  ctx.strokeStyle = COLORS.rule;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, 1066);
  ctx.lineTo(innerRight, 1066);
  ctx.stroke();

  const barcodeBars = generateBarcodeBars(`${refCode}-${report.totalDollarMiss}`);
  const totalUnits = barcodeBars.reduce((sum, u) => sum + u, 0);
  const barcodeW = 480;
  const barcodeH = 54;
  const unitW = barcodeW / totalUnits;
  let barX = centerX - barcodeW / 2;
  const barcodeY = 1090;

  ctx.fillStyle = COLORS.ink;
  barcodeBars.forEach((units, idx) => {
    const w = units * unitW;
    if (idx % 2 === 0) {
      ctx.fillRect(barX, barcodeY, Math.max(1.2, w), barcodeH);
    }
    barX += w;
  });

  ctx.fillStyle = COLORS.muted;
  ctx.font = `500 13px ${FONT_MONO}`;
  drawTrackedText(
    ctx,
    `* CMS-MRF · ${refCode} · AUDIT COPY *`,
    centerX,
    1166,
    2.0,
    'center'
  );

  ctx.fillStyle = COLORS.ink;
  ctx.font = `600 16px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    'Real negotiated & paid rates · Zero chargemaster sticker prices',
    centerX,
    1210
  );

  ctx.fillStyle = COLORS.muted;
  ctx.font = `400 14px ${FONT_SANS}`;
  ctx.fillText(
    'Verified CMS Hospital, ASC & Physician data (anonymized by facility type) · iFHP',
    centerX,
    1236
  );

  // Subtle archival footer stamp outside the slip
  ctx.fillStyle = COLORS.subtle;
  ctx.font = `500 12px ${FONT_MONO}`;
  drawTrackedText(
    ctx,
    'BILLED ALIVE  ·  HEALTHCARE COST DISPARITY AUDIT',
    centerX,
    1326,
    2.2,
    'center'
  );

  return canvas;
}

export function downloadReceiptPng(
  results: RoundResult[],
  report: FinalReport
): void {
  const canvas = renderReceiptCanvas(results, report);
  const refSlug = buildStatementRef(results, report).toLowerCase();
  const filename = `billed-alive-${refSlug}.png`;

  const triggerLinkDownload = (href: string, revoke?: () => void) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (revoke) {
      window.setTimeout(revoke, 1000);
    }
  };

  if (typeof canvas.toBlob === 'function') {
    canvas.toBlob((blob) => {
      if (blob) {
        const objectUrl = URL.createObjectURL(blob);
        triggerLinkDownload(objectUrl, () => URL.revokeObjectURL(objectUrl));
      } else {
        triggerLinkDownload(canvas.toDataURL('image/png'));
      }
    }, 'image/png');
    return;
  }

  triggerLinkDownload(canvas.toDataURL('image/png'));
}
