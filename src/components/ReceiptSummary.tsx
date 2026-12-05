import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  Copy,
  Database,
  Download,
  RotateCcw,
} from 'lucide-react';
import { ALL_GAME_ROUNDS } from '../data/cases';
import type { FinalReport, RoundResult } from '../lib/scoring';
import { buildShareText, formatUSD } from '../lib/scoring';
import {
  buildStatementRef,
  downloadReceiptPng,
  formatDirectionSummary,
  formatStatementDate,
  generateBarcodeBars,
  getAccuracyColor,
} from '../lib/receiptCanvas';

interface ReceiptSummaryProps {
  results: RoundResult[];
  report: FinalReport;
  onReplay: () => void;
  onJumpToExplorer: () => void;
}

function SerratedEdge({ position }: { position: 'top' | 'bottom' }) {
  const teeth = 36;
  const width = 720;
  const height = 12;
  const step = width / teeth;

  const points: string[] = [];
  if (position === 'top') {
    points.push(`0,${height}`);
    for (let i = 0; i < teeth; i += 1) {
      const midX = i * step + step / 2;
      const endX = (i + 1) * step;
      points.push(`${midX},1`, `${endX},${height}`);
    }
    points.push(`${width},${height}`, `0,${height}`);
  } else {
    points.push(`0,0`);
    for (let i = 0; i < teeth; i += 1) {
      const midX = i * step + step / 2;
      const endX = (i + 1) * step;
      points.push(`${midX},${height - 1}`, `${endX},0`);
    }
    points.push(`${width},0`, `0,0`);
  }

  const strokeLinePoints: string[] = [];
  if (position === 'top') {
    strokeLinePoints.push(`0,${height}`);
    for (let i = 0; i < teeth; i += 1) {
      const midX = i * step + step / 2;
      const endX = (i + 1) * step;
      strokeLinePoints.push(`${midX},1`, `${endX},${height}`);
    }
  } else {
    strokeLinePoints.push(`0,0`);
    for (let i = 0; i < teeth; i += 1) {
      const midX = i * step + step / 2;
      const endX = (i + 1) * step;
      strokeLinePoints.push(`${midX},${height - 1}`, `${endX},0`);
    }
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="block h-3 w-full select-none"
    >
      <polygon points={points.join(' ')} fill="#FFFFFF" />
      <polyline
        points={strokeLinePoints.join(' ')}
        fill="none"
        stroke="#E5E0D5"
        strokeWidth="1.25"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function ReceiptBarcode({ seed, caption }: { seed: string; caption: string }) {
  const { bars, totalUnits } = useMemo(() => {
    const pattern = generateBarcodeBars(seed);
    let cursor = 0;
    const rects: Array<{ x: number; width: number }> = [];
    pattern.forEach((units, index) => {
      if (index % 2 === 0) {
        rects.push({ x: cursor, width: units });
      }
      cursor += units;
    });
    return { bars: rects, totalUnits: cursor };
  }, [seed]);

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${totalUnits} 38`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="h-11 w-full max-w-[300px]"
      >
        {bars.map((bar, idx) => (
          <rect
            key={`${bar.x}-${idx}`}
            x={bar.x}
            y={0}
            width={bar.width}
            height={38}
            fill="#141413"
          />
        ))}
      </svg>
      <p className="mt-2 text-center font-mono text-[10px] tracking-[0.18em] text-[#5C5852] uppercase">
        {caption}
      </p>
    </div>
  );
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ReceiptSummary({
  results,
  report,
  onReplay,
  onJumpToExplorer,
}: ReceiptSummaryProps) {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const downloadTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (downloadTimerRef.current !== null) {
        window.clearTimeout(downloadTimerRef.current);
      }
    };
  }, []);

  const statementDate = useMemo(() => formatStatementDate(), []);
  const statementRef = useMemo(
    () => buildStatementRef(results, report),
    [results, report]
  );
  const shareText = useMemo(
    () => buildShareText(results, report),
    [results, report]
  );
  const directionSummary = useMemo(
    () => formatDirectionSummary(results, report),
    [results, report]
  );

  const handleDownloadPng = () => {
    downloadReceiptPng(results, report);
    setDownloaded(true);
    if (downloadTimerRef.current !== null) {
      window.clearTimeout(downloadTimerRef.current);
    }
    downloadTimerRef.current = window.setTimeout(() => {
      setDownloaded(false);
    }, 2500);
  };

  const handleCopyShare = async () => {
    const success = await copyTextWithFallback(shareText);
    if (success) {
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2500);
    }
  };

  return (
    <section
      aria-label="Final Medical Billing Audit Receipt"
      className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12"
    >
      {/* Editorial Intro Strip */}
      <div className="mb-7 text-center lg:mb-9 lg:text-left">
        <p className="font-mono text-[11px] font-semibold tracking-[0.2em] text-[#C92A2A] uppercase">
          Audit Complete · Final Statement Issued
        </p>
        <h2 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl">
          Your Explanation of Shock
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C5852] sm:text-base">
          Real negotiated insurer rates, discounted cash prices, and actual
          Medicare paid amounts across {ALL_GAME_ROUNDS.length} verified CMS
          disclosures (anonymized by facility type) — zero chargemaster sticker
          prices.
        </p>
      </div>

      {/* Main Two-Column Responsive Layout: Receipt Slip + Action Rail */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_330px]">
        {/* LEFT: Thermal Medical Receipt Slip */}
        <div className="mx-auto w-full max-w-[620px] drop-shadow-[0_14px_30px_rgba(20,20,19,0.08)] lg:mx-0 lg:max-w-none">
          <SerratedEdge position="top" />

          <article className="relative border-x border-[#E5E0D5] bg-[#FFFFFF] px-4 py-6 sm:px-8 sm:py-8">
            {/* Top EOB Stamp Header */}
            <header className="text-center">
              <p className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#C92A2A] uppercase sm:text-[11px]">
                EXPLANATION OF SHOCK · THIS IS NOT A BILL
              </p>
              <h3 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-[#141413] sm:text-[38px]">
                Billed Alive
              </h3>
              <p className="mt-1 font-mono text-[10px] tracking-[0.16em] text-[#5C5852] uppercase">
                U.S. Healthcare Price Transparency Audit
              </p>

              {/* Double rule + Metadata Row */}
              <div className="mt-5 border-t-2 border-[#141413] pt-0.5">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-y border-[#E5E0D5] py-2 font-mono text-[11px] text-[#5C5852]">
                  <span>DATE: {statementDate}</span>
                  <span>CASES: {String(results.length).padStart(2, '0')}</span>
                  <span>REF: {statementRef}</span>
                </div>
              </div>
            </header>

            {/* Angled Red Rubber Stamp Box (Patient Tier) */}
            <div className="my-6 flex justify-center">
              <div className="relative w-full max-w-[440px] -rotate-1 rounded-sm border-2 border-[#C92A2A] bg-[#C92A2A]/[0.035] p-1 text-center shadow-[inset_0_0_0_1px_rgba(201,42,42,0.12)] sm:-rotate-[1.75deg]">
                <div className="rounded-[2px] border border-[#C92A2A]/45 px-4 py-3.5 sm:px-5 sm:py-4">
                  <div className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#C92A2A] uppercase">
                    {report.tier.stampCode}
                  </div>
                  <p className="mt-1 font-serif text-2xl font-bold tracking-tight text-[#C92A2A] sm:text-[28px]">
                    {report.tier.title}
                  </p>
                  <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#8F1D1D] sm:text-[13px]">
                    {report.tier.summary}
                  </p>
                </div>
              </div>
            </div>

            {/* Itemized 5-Round Tabular Ledger */}
            <div>
              {/* Desktop/Tablet Column Header */}
              <div className="hidden border-b border-dashed border-[#C8C0B2] pb-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#5C5852] uppercase sm:grid sm:grid-cols-[minmax(0,1fr)_88px_94px_118px] sm:items-center sm:gap-2">
                <span>Case / Procedure</span>
                <span className="text-right">Your Est</span>
                <span className="text-right">Real Rate</span>
                <span className="text-right">Miss</span>
              </div>

              {/* Mobile Ledger Label */}
              <div className="flex items-center justify-between border-b border-dashed border-[#C8C0B2] pb-2 font-mono text-[10px] font-bold tracking-[0.14em] text-[#5C5852] uppercase sm:hidden">
                <span>Itemized Cases</span>
                <span>Est / Real / Miss</span>
              </div>

              <ol className="divide-y divide-[#EFECE6]">
                {results.map((item) => {
                  const accentColor = getAccuracyColor(item.emoji);
                  const pct = Math.round(Math.abs(item.percentError));
                  const dirText =
                    item.signedDiff < 0
                      ? `↓ ${pct}% low`
                      : item.signedDiff > 0
                        ? `↑ ${pct}% high`
                        : 'exact';

                  return (
                    <li key={item.roundId} className="py-3.5">
                      {/* Desktop / Tablet Row */}
                      <div className="hidden sm:grid sm:grid-cols-[minmax(0,1fr)_88px_94px_118px] sm:items-start sm:gap-2">
                        <div className="flex min-w-0 items-start gap-2.5 pr-2">
                          <span className="mt-0.5 shrink-0 rounded border border-[#E5E0D5] bg-[#FAF8F4] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-[#5C5852]">
                            {String(item.roundNumber).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p
                              title={item.procedure}
                              className="truncate text-sm font-semibold leading-5 text-[#141413]"
                            >
                              {item.procedure}
                            </p>
                            <p
                              title={
                                item.targetLabel
                                  ? `${item.hospital} · ${item.targetLabel}`
                                  : item.hospital
                              }
                              className="mt-0.5 truncate text-xs leading-4 text-[#5C5852]"
                            >
                              {item.hospital}
                              {item.targetLabel ? ` · ${item.targetLabel}` : ''}
                            </p>
                            {item.trapPickedCorrectly !== undefined && (
                              <p className="mt-0.5 font-mono text-[10px] text-[#5C5852]">
                                Cash paradox:{' '}
                                <span
                                  className={
                                    item.trapPickedCorrectly
                                      ? 'font-semibold text-[#1B7F5C]'
                                      : 'font-semibold text-[#C92A2A]'
                                  }
                                >
                                  {item.trapPickedCorrectly
                                    ? 'spotted it'
                                    : 'caught in trap'}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="whitespace-nowrap text-right font-mono text-xs leading-5 tabular-nums text-[#5C5852]">
                          {formatUSD(item.guess)}
                        </div>

                        <div className="whitespace-nowrap text-right font-mono text-xs font-semibold leading-5 tabular-nums text-[#141413]">
                          {formatUSD(item.actual)}
                        </div>

                        <div className="whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1.5 font-mono text-xs font-bold leading-5 tabular-nums">
                            <span style={{ color: accentColor }}>
                              {formatUSD(item.dollarMiss)}
                            </span>
                            <span
                              aria-label={`Accuracy indicator ${item.emoji}`}
                              className="text-sm leading-none"
                            >
                              {item.emoji}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] leading-4 tabular-nums text-[#78716C]">
                            {dirText}
                          </div>
                        </div>
                      </div>

                      {/* Mobile 375px-Optimized Row */}
                      <div className="sm:hidden">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-start gap-2">
                            <span className="mt-0.5 shrink-0 rounded border border-[#E5E0D5] bg-[#FAF8F4] px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-[#5C5852]">
                              {String(item.roundNumber).padStart(2, '0')}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                title={item.procedure}
                                className="truncate text-[13px] font-semibold leading-5 text-[#141413]"
                              >
                                {item.procedure}
                              </p>
                              <p
                                title={
                                  item.targetLabel
                                    ? `${item.hospital} · ${item.targetLabel}`
                                    : item.hospital
                                }
                                className="mt-0.5 truncate text-[11px] leading-4 text-[#5C5852]"
                              >
                                {item.hospital}
                                {item.targetLabel ? ` · ${item.targetLabel}` : ''}
                              </p>
                            </div>
                          </div>
                          <span
                            aria-label={`Accuracy indicator ${item.emoji}`}
                            className="mt-0.5 shrink-0 text-base leading-none"
                          >
                            {item.emoji}
                          </span>
                        </div>

                        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded bg-[#FAF8F4] px-2.5 py-2 font-mono tabular-nums">
                          <div className="min-w-0">
                            <div className="text-[9px] tracking-[0.12em] text-[#5C5852] uppercase">
                              Your Est
                            </div>
                            <div className="mt-0.5 truncate text-[11px] text-[#5C5852]">
                              {formatUSD(item.guess)}
                            </div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-[9px] tracking-[0.12em] text-[#5C5852] uppercase">
                              Real Rate
                            </div>
                            <div className="mt-0.5 truncate text-[11px] font-semibold text-[#141413]">
                              {formatUSD(item.actual)}
                            </div>
                          </div>
                          <div className="min-w-0 text-right">
                            <div className="text-[9px] tracking-[0.12em] text-[#5C5852] uppercase">
                              Miss
                            </div>
                            <div
                              className="mt-0.5 truncate text-[11px] font-bold"
                              style={{ color: accentColor }}
                            >
                              {formatUSD(item.dollarMiss)}
                            </div>
                            <div className="truncate text-[9px] text-[#78716C]">
                              {dirText}
                            </div>
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* Perforated Dashed Ledger Divider with Ticket Notches */}
            <div className="relative -mx-4 my-6 flex items-center sm:-mx-8">
              <span
                aria-hidden="true"
                className="h-5 w-2.5 shrink-0 rounded-r-full border-y border-r border-[#E5E0D5] bg-[#FAF8F4]"
              />
              <div className="mx-2 flex-1 border-t-2 border-dashed border-[#C8C0B2]" />
              <span
                aria-hidden="true"
                className="h-5 w-2.5 shrink-0 rounded-l-full border-y border-l border-[#E5E0D5] bg-[#FAF8F4]"
              />
            </div>

            {/* Giant TOTAL DOLLAR MISS Section */}
            <div className="text-center">
              <p className="font-mono text-[11px] font-bold tracking-[0.2em] text-[#5C5852] uppercase">
                Total Dollar Miss
              </p>
              <p
                className={`mt-1.5 font-mono font-bold tracking-tight tabular-nums text-[#C92A2A] ${
                  formatUSD(report.totalDollarMiss).length > 10
                    ? 'text-3xl sm:text-4xl'
                    : 'text-4xl sm:text-5xl'
                }`}
              >
                {formatUSD(report.totalDollarMiss)}
              </p>
              <p className="mt-2 text-sm font-medium text-[#141413]">
                {directionSummary}
              </p>

              {/* Accuracy Strip + Average Error */}
              <div className="mt-3.5 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[#E5E0D5] bg-[#FAF8F4] px-3.5 py-1.5">
                <span
                  className="text-base tracking-widest"
                  aria-label={`Round accuracy strip: ${report.emojiStrip}`}
                >
                  {report.emojiStrip}
                </span>
                <span
                  aria-hidden="true"
                  className="h-3.5 w-px bg-[#D6CFC2]"
                />
                <span className="font-mono text-[11px] font-semibold tabular-nums text-[#5C5852]">
                  AVG MISS {Math.round(report.averagePercentError)}%
                </span>
              </div>
            </div>

            {/* Barcode + CMS / iFHP Source Footer */}
            <footer className="mt-7 border-t border-[#E5E0D5] pt-6">
              <ReceiptBarcode
                seed={`${statementRef}-${report.totalDollarMiss}`}
                caption={`* CMS-MRF · ${statementRef} · NOT FOR REIMBURSEMENT *`}
              />
              <p className="mt-4 text-center text-[11px] leading-relaxed text-[#5C5852]">
                <strong className="font-semibold text-[#141413]">
                  Real negotiated &amp; paid rates · Zero chargemaster sticker
                  prices.
                </strong>{' '}
                Sourced from CMS Medicare Paid, ASC/OPPS &amp; Hospital Price
                Transparency filings (anonymized by facility type, incl.{' '}
                <em>The New York Times Upshot</em> &amp;{' '}
                <em>The Wall Street Journal</em> disclosures) and iFHP /
                Peterson-KFF international benchmarks.
              </p>
            </footer>
          </article>

          <SerratedEdge position="bottom" />
        </div>

        {/* RIGHT (Desktop) / BELOW (Mobile): Action & Share Rail */}
        <aside className="mx-auto w-full max-w-[620px] space-y-4 lg:sticky lg:top-6 lg:mx-0 lg:max-w-none">
          <div className="border border-[#E5E0D5] bg-[#FFFFFF] p-5 shadow-[0_2px_14px_rgba(20,20,19,0.04)] sm:p-6">
            <p className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#5C5852] uppercase">
              Share &amp; Export
            </p>
            <h3 className="mt-1 font-serif text-2xl font-semibold text-[#141413]">
              Send Your Receipt
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5C5852]">
              Download a high-resolution 1080×1350 thermal statement PNG or copy
              a spoiler-free score grid.
            </p>

            {/* Primary Viral CTAs */}
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleDownloadPng}
                className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-3 text-sm font-semibold transition-colors ${
                  downloaded
                    ? 'bg-[#1B7F5C] text-white'
                    : 'bg-[#141413] text-white hover:bg-[#2A2927]'
                }`}
              >
                {downloaded ? (
                  <>
                    <Check className="h-4 w-4 shrink-0" />
                    <span>Receipt PNG Downloaded!</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 shrink-0" />
                    <span>Download Receipt PNG</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyShare}
                className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm border px-4 py-3 text-sm font-semibold transition-colors ${
                  copied
                    ? 'border-[#1B7F5C] bg-[#1B7F5C]/10 text-[#1B7F5C]'
                    : 'border-[#141413] bg-[#FFFFFF] text-[#141413] hover:bg-[#FAF8F4]'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 shrink-0" />
                    <span>Copied to Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" />
                    <span>Copy Shareable Score</span>
                  </>
                )}
              </button>
            </div>

            {/* Compact Live Preview of Wordle-Style Share Text */}
            <div className="mt-4 rounded-sm border border-[#E5E0D5] bg-[#FAF8F4] p-3">
              <p className="mb-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#5C5852] uppercase">
                Clipboard Preview
              </p>
              <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-[#141413]">
                {shareText}
              </pre>
            </div>

            {/* Secondary Navigation Actions */}
            <div className="mt-5 flex flex-col gap-2 border-t border-[#E5E0D5] pt-5">
              <button
                type="button"
                onClick={onJumpToExplorer}
                className="inline-flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm border border-[#E5E0D5] bg-[#FAF8F4] px-3.5 py-2.5 text-left text-xs font-semibold text-[#141413] transition-colors hover:border-[#141413]/40 hover:bg-[#F3EFE6]"
              >
                <span className="inline-flex items-center gap-2">
                  <Database className="h-3.5 w-3.5 text-[#C92A2A]" />
                  <span>Explore Full Dataset</span>
                </span>
                <ArrowDown className="h-3.5 w-3.5 text-[#5C5852]" />
              </button>

              <button
                type="button"
                onClick={onReplay}
                className="flex w-full cursor-pointer flex-col items-center justify-center rounded-sm border border-[#141413]/25 bg-[#FFFFFF] px-3.5 py-2.5 text-center transition-colors hover:border-[#141413] hover:bg-[#FAF8F4]"
              >
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#141413]">
                  <RotateCcw className="h-3.5 w-3.5 text-[#C92A2A]" />
                  <span>Play 5 New Cases</span>
                </span>
                <span className="mt-0.5 text-[10px] text-[#5C5852]">
                  Deals a fresh random set from {ALL_GAME_ROUNDS.length} verified disclosures
                </span>
              </button>
            </div>
          </div>

          {/* Quick EOB Legend Note */}
          <div className="border border-[#E5E0D5] bg-[#FFFFFF]/70 px-4 py-3 text-[11px] leading-relaxed text-[#5C5852]">
            <p className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#141413] uppercase">
              Accuracy Key
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10px]">
              <span>🟩 Within 15%</span>
              <span>🟨 Within 40%</span>
              <span>🟧 Within 75%</span>
              <span>🟥 Over 75% off</span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
