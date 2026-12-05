import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Plane, Receipt } from 'lucide-react';
import type { AnomalyTag, GameRound, PriceRole } from '../data/cases';
import { formatUSD, type RoundResult } from '../lib/scoring';

export interface DisparityRevealProps {
  round: GameRound;
  result: RoundResult;
  totalRounds: number;
  isLastRound: boolean;
  onNext: () => void;
}

const ANOMALY_BADGE_CLASSES: Record<AnomalyTag, string> = {
  'Same Insurer': 'border-[#334155]/30 bg-[#334155]/[0.07] text-[#334155]',
  'Cash Beats Insurance':
    'border-[#1B7F5C]/30 bg-[#1B7F5C]/[0.07] text-[#1B7F5C]',
  'Medicare Markup': 'border-[#B45309]/30 bg-[#B45309]/[0.07] text-[#B45309]',
  'Same Building': 'border-[#C92A2A]/30 bg-[#C92A2A]/[0.06] text-[#C92A2A]',
  'Same City': 'border-[#1E40AF]/25 bg-[#1E40AF]/[0.06] text-[#1E40AF]',
  'Site of Service': 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
  'Flight Arbitrage': 'border-[#1B7F5C]/30 bg-[#1B7F5C]/[0.07] text-[#1B7F5C]',
};

function getBarColorClass(role: PriceRole, isTarget: boolean): string {
  if (role === 'sticker') return 'bg-[#C92A2A]';
  if (role === 'cash' || role === 'international') return 'bg-[#1B7F5C]';
  if (role === 'benchmark') return 'bg-[#78716C]';
  return isTarget ? 'bg-[#C92A2A]' : 'bg-[#334155]';
}

export function DisparityReveal({
  round,
  result,
  totalRounds,
  isLastRound,
  onNext,
}: DisparityRevealProps) {
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setAnimated(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [round.id]);

  const priceAmounts = round.prices.map((p) => p.amount);
  const minPrice = Math.min(...priceAmounts);
  const maxDataPrice = Math.max(...priceAmounts, 1);
  const isOffScaleHigh = result.guess > maxDataPrice * 1.4;
  const scaleMax = isOffScaleHigh
    ? maxDataPrice * 1.04
    : Math.max(maxDataPrice, result.guess, 1) * 1.04;

  const guessPct = isOffScaleHigh
    ? 100
    : Math.min(98, Math.max(2, (result.guess / scaleMax) * 100));

  const isClose = result.percentError <= 15;
  const isExact = result.dollarMiss === 0;
  const directionLabel = isExact
    ? 'Exact match'
    : result.signedDiff < 0
      ? 'Underestimated'
      : 'Overestimated';

  const missToneClass = isClose
    ? 'border-[#1B7F5C]/30 bg-[#1B7F5C]/[0.07] text-[#1B7F5C]'
    : result.signedDiff < 0
      ? 'border-[#C92A2A]/30 bg-[#C92A2A]/[0.07] text-[#C92A2A]'
      : 'border-[#B45309]/30 bg-[#B45309]/[0.07] text-[#B45309]';

  const flight = round.flightBreakdown;
  const flightTripTotal = flight
    ? flight.flightCost + flight.hotelCost + flight.abroadProcedureCost
    : 0;
  const flightNetSavings = flight
    ? flight.usProcedureCost - flightTripTotal
    : 0;

  return (
    <div>
      {/* Quiet 1-Line Facility Context */}
      <div className="text-xs text-[#5C5852]">
        <span className="font-medium text-[#141413]">{round.hospital}</span>
        <span className="mx-1.5 text-[#E5E0D5]" aria-hidden="true">
          ·
        </span>
        <span>{round.city}</span>
        <span className="mx-1.5 text-[#E5E0D5]" aria-hidden="true">
          ·
        </span>
        <span className="font-mono text-[11px]">{round.billingCode}</span>
      </div>

      {/* Focal Point #1: Unveiled Anomaly Tag + Reveal Headline */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] ${ANOMALY_BADGE_CLASSES[round.anomalyTag]}`}
        >
          {round.anomalyTag}
        </span>
        <span className="font-mono text-xs text-[#5C5852]">
          {round.headlineStat}
        </span>
      </div>

      <h2 className="mt-2.5 font-serif text-3xl font-medium leading-[1.12] tracking-[-0.015em] text-[#141413] sm:text-4xl">
        {round.revealTitle}
      </h2>

      {/* Split Verdict Banner: Actual Rate vs. Your Guess + Dollar Miss Badge */}
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-y border-[#E5E0D5] py-4">
        <div className="flex items-baseline gap-6 sm:gap-9">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5852]">
              Actual Rate
            </div>
            <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums text-[#141413] sm:text-3xl">
              {formatUSD(result.actual)}
            </div>
          </div>

          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5852]">
              Your Guess
            </div>
            <div className="mt-0.5 font-mono text-2xl font-medium tabular-nums text-[#5C5852] sm:text-3xl">
              {formatUSD(result.guess)}
            </div>
          </div>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${missToneClass}`}
        >
          <span aria-hidden="true">{result.emoji}</span>
          <span>
            {isExact
              ? 'Exact match · $0'
              : `Off by ${formatUSD(result.dollarMiss)} · ${directionLabel}`}
          </span>
        </div>
      </div>

      {/* Focal Point #2: Open Horizontal Disparity Bars */}
      <div className="mt-6">
        <div className="relative pt-8">
          {/* Pinned YOUR GUESS Callout Pill (clamped strictly inside [0%, 100%]) */}
          <div
            className="pointer-events-none absolute top-0 z-20 max-w-full whitespace-nowrap transition-opacity duration-500"
            style={{
              left: `${guessPct}%`,
              transform: `translateX(-${guessPct}%)`,
              opacity: animated ? 1 : 0,
            }}
          >
            <span className="inline-flex max-w-full items-center gap-1.5 overflow-hidden bg-[#141413] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] tabular-nums text-[#FAF8F4]">
              {isOffScaleHigh ? (
                <>
                  <span>Your guess: {formatUSD(result.guess)}</span>
                  <span aria-hidden="true">→</span>
                </>
              ) : (
                <>
                  <span>Your guess</span>
                  <span className="text-[#E5E0D5]">·</span>
                  <span>{formatUSD(result.guess)}</span>
                </>
              )}
            </span>
          </div>

          {/* Open Bars Area (no boxed borders around rows) */}
          <div className="relative space-y-4 py-2">
            {/* Vertical Dashed Needle */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-px border-l-2 border-dashed border-[#141413]/70 transition-opacity duration-500"
              style={{
                left: isOffScaleHigh ? 'calc(100% - 2px)' : `${guessPct}%`,
                opacity: animated ? 1 : 0,
              }}
              aria-hidden="true"
            />

            {round.prices.map((point) => {
              const widthPct = Math.max(
                1.5,
                Math.min(100, (point.amount / scaleMax) * 100),
              );
              const isTarget =
                point.amount === round.targetPrice &&
                (point.label === round.targetLabel ||
                  round.targetLabel
                    .toLowerCase()
                    .includes(point.label.toLowerCase()) ||
                  point.label
                    .toLowerCase()
                    .includes(round.targetLabel.toLowerCase()) ||
                  round.prices.filter((p) => p.amount === round.targetPrice)
                    .length === 1);
              const isAnchor = point.amount === round.anchorPrice && !isTarget;
              const multiple = minPrice > 0 ? point.amount / minPrice : 1;

              return (
                <div key={`${point.label}-${point.amount}`} className="relative">
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                      <span
                        className={`text-sm leading-snug ${
                          isTarget
                            ? 'font-semibold text-[#141413]'
                            : 'font-medium text-[#141413]'
                        }`}
                      >
                        {point.label}
                      </span>
                      {point.sublabel && (
                        <span className="text-xs text-[#5C5852]">
                          {point.sublabel}
                        </span>
                      )}
                      {isTarget && (
                        <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.1em] text-[#C92A2A]">
                          · TARGET
                        </span>
                      )}
                      {isAnchor && (
                        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-[#5C5852]">
                          · ANCHOR
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-baseline gap-2 font-mono tabular-nums">
                      {multiple >= 1.05 && (
                        <span className="text-[11px] text-[#5C5852]">
                          {multiple.toFixed(1)}×
                        </span>
                      )}
                      <span
                        className={`text-sm font-semibold ${
                          point.role === 'cash' ||
                          point.role === 'international'
                            ? 'text-[#1B7F5C]'
                            : isTarget || point.role === 'sticker'
                              ? 'text-[#C92A2A]'
                              : 'text-[#141413]'
                        }`}
                      >
                        {formatUSD(point.amount)}
                      </span>
                    </div>
                  </div>

                  {/* Clean Open Bar Track */}
                  <div className="h-3 w-full bg-[#FAF8F4]">
                    <div
                      className={`h-full transition-[width] duration-700 ease-out ${getBarColorClass(
                        point.role,
                        isTarget,
                      )}`}
                      style={{ width: animated ? `${widthPct}%` : '0%' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Concise Editorial Punchline */}
      <p className="mt-6 border-l-2 border-[#C92A2A] pl-4 font-serif text-lg leading-snug text-[#141413] sm:text-xl">
        {round.punchline}
      </p>

      {/* Flight-Out Breakdown (when present on international cases) */}
      {flight && (
        <div className="mt-6 border-y border-[#1B7F5C]/25 bg-[#1B7F5C]/[0.04] px-4 py-4">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1B7F5C]">
            <Plane className="h-3.5 w-3.5" aria-hidden="true" />
            <span>The Flight-Out Math · {flight.destination}</span>
          </div>

          <dl className="mt-3 space-y-1.5 font-mono text-xs tabular-nums sm:text-sm">
            <div className="flex items-center justify-between gap-4 text-[#5C5852]">
              <dt>Round-trip flight to {flight.destination}</dt>
              <dd className="text-[#141413]">
                {formatUSD(flight.flightCost)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 text-[#5C5852]">
              <dt>{flight.hotelNights}-night hotel recovery stay</dt>
              <dd className="text-[#141413]">
                {formatUSD(flight.hotelCost)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 text-[#5C5852]">
              <dt>Procedure in {flight.destination}</dt>
              <dd className="text-[#141413]">
                {formatUSD(flight.abroadProcedureCost)}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-dashed border-[#1B7F5C]/30 pt-2 font-semibold text-[#141413]">
              <dt>All-in abroad vs. U.S. avg ({formatUSD(flight.usProcedureCost)})</dt>
              <dd>{formatUSD(flightTripTotal)}</dd>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1 text-sm font-semibold text-[#1B7F5C]">
              <dt>Still left in your pocket</dt>
              <dd>{formatUSD(Math.max(0, flightNetSavings))}</dd>
            </div>
          </dl>
        </div>
      )}

      {/* Quiet 1-Line Source Citation */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[#E5E0D5] pt-4 text-xs text-[#5C5852]">
        <span className="min-w-0 truncate">
          Source: {round.source.publication} ({round.source.year})
        </span>
        <a
          href={round.source.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-[#141413] underline decoration-[#E5E0D5] underline-offset-4 transition-colors hover:decoration-[#141413]"
        >
          <span>Inspect source</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>

      {/* Prominent Bottom CTA */}
      <div className="mt-6">
        <button
          type="button"
          onClick={onNext}
          className="group inline-flex w-full cursor-pointer items-center justify-center gap-2.5 bg-[#141413] px-6 py-4 text-sm font-medium tracking-[0.01em] text-[#FAF8F4] transition-colors hover:bg-[#2A2926] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C92A2A]"
        >
          {isLastRound ? (
            <>
              <Receipt className="h-4 w-4" aria-hidden="true" />
              <span>View Your Hospital Receipt</span>
            </>
          ) : (
            <>
              <span>
                Next Case ({round.roundNumber + 1} of {totalRounds})
              </span>
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </>
          )}
        </button>
        <div className="mt-2 hidden text-center font-mono text-[11px] text-[#5C5852] sm:block">
          Press{' '}
          <kbd className="border border-[#E5E0D5] bg-[#FAF8F4] px-1.5 py-0.5 text-[10px] text-[#141413]">
            Enter
          </kbd>{' '}
          to continue
        </div>
      </div>
    </div>
  );
}
