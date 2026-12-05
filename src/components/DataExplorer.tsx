import { useMemo, useState } from 'react';
import {
  ArrowDownWideNarrow,
  Building2,
  ChevronDown,
  ExternalLink,
  FileText,
  Filter,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { AnomalyTag, HealthcareCase, PriceRole } from '../data/cases';
import { formatUSD } from '../lib/scoring';

type FilterOption = 'All' | AnomalyTag;
type SortOption = 'multiple' | 'gap';

const PAGE_SIZE = 12;

const ANOMALY_TAGS: AnomalyTag[] = [
  'Site of Service',
  'Same City',
  'Medicare Markup',
  'Same Building',
  'Same Insurer',
  'Cash Beats Insurance',
  'Flight Arbitrage',
];

const ANOMALY_BADGE_STYLES: Record<AnomalyTag, string> = {
  'Site of Service': 'bg-[#F0FDFA] text-[#0F766E] border-[#99F6E4]',
  'Same Insurer': 'bg-[#334155]/10 text-[#334155] border-[#334155]/25',
  'Cash Beats Insurance': 'bg-[#1B7F5C]/10 text-[#1B7F5C] border-[#1B7F5C]/25',
  'Medicare Markup': 'bg-[#B45309]/10 text-[#B45309] border-[#B45309]/25',
  'Same Building': 'bg-[#C92A2A]/10 text-[#C92A2A] border-[#C92A2A]/25',
  'Same City': 'bg-[#1E40AF]/10 text-[#1E40AF] border-[#1E40AF]/25',
  'Flight Arbitrage': 'bg-[#6D28D9]/10 text-[#6D28D9] border-[#6D28D9]/25',
};

const ROLE_LABELS: Record<PriceRole, string> = {
  benchmark: 'Benchmark',
  cash: 'Self-Pay Cash',
  insurer: 'Insurer Rate',
  sticker: 'Sticker / Max',
  international: 'International',
};

function getRoleBarColor(role: PriceRole, isHighest: boolean): string {
  switch (role) {
    case 'benchmark':
      return 'bg-[#8C857B]';
    case 'cash':
      return 'bg-[#1B7F5C]';
    case 'international':
      return 'bg-[#0F766E]';
    case 'sticker':
      return 'bg-[#C92A2A]';
    case 'insurer':
      return isHighest ? 'bg-[#B45309]' : 'bg-[#334155]';
  }
}

function getRoleDotColor(role: PriceRole): string {
  switch (role) {
    case 'benchmark':
      return 'bg-[#8C857B]';
    case 'cash':
      return 'bg-[#1B7F5C]';
    case 'international':
      return 'bg-[#0F766E]';
    case 'sticker':
      return 'bg-[#C92A2A]';
    case 'insurer':
      return 'bg-[#334155]';
  }
}

function getRolePillStyle(role: PriceRole, isHighest: boolean): string {
  switch (role) {
    case 'benchmark':
      return 'text-[#5C5852] bg-[#EFECE5]';
    case 'cash':
      return 'text-[#1B7F5C] bg-[#1B7F5C]/10';
    case 'international':
      return 'text-[#0F766E] bg-[#0F766E]/10';
    case 'sticker':
      return 'text-[#C92A2A] bg-[#C92A2A]/10';
    case 'insurer':
      return isHighest
        ? 'text-[#B45309] bg-[#B45309]/10'
        : 'text-[#334155] bg-[#334155]/10';
  }
}

interface EnrichedCase {
  item: HealthcareCase;
  sortedPrices: HealthcareCase['prices'];
  minPrice: number;
  maxPrice: number;
  dollarGap: number;
  spreadMultiple: number;
  searchText: string;
}

function enrichCase(item: HealthcareCase): EnrichedCase {
  const sortedPrices = [...item.prices].sort((a, b) => a.amount - b.amount);
  const minPrice = sortedPrices.length > 0 ? sortedPrices[0].amount : 0;
  const maxPrice =
    sortedPrices.length > 0 ? sortedPrices[sortedPrices.length - 1].amount : 0;
  const dollarGap = Math.max(0, maxPrice - minPrice);
  const spreadMultiple = minPrice > 0 ? maxPrice / minPrice : 1;

  const searchText = [
    item.hospital,
    item.city,
    item.procedure,
    item.billingCode,
    item.anomalyTag,
    ...item.prices.map((p) => `${p.label} ${p.sublabel ?? ''}`),
  ]
    .join(' ')
    .toLowerCase();

  return {
    item,
    sortedPrices,
    minPrice,
    maxPrice,
    dollarGap,
    spreadMultiple,
    searchText,
  };
}

function formatMultiple(multiple: number): string {
  return multiple >= 100
    ? `${Math.round(multiple)}×`
    : `${multiple.toFixed(1)}×`;
}

export function DataExplorer({
  cases,
  id,
}: {
  cases: HealthcareCase[];
  id?: string;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterOption>('All');
  const [sortBy, setSortBy] = useState<SortOption>('multiple');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const enrichedCases = useMemo(() => cases.map(enrichCase), [cases]);

  const searchTokens = useMemo(
    () =>
      searchQuery
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .filter(Boolean),
    [searchQuery],
  );

  const searchMatchedCases = useMemo(() => {
    if (searchTokens.length === 0) {
      return enrichedCases;
    }
    return enrichedCases.filter((entry) =>
      searchTokens.every((token) => entry.searchText.includes(token)),
    );
  }, [enrichedCases, searchTokens]);

  const tagCounts = useMemo(() => {
    const counts: Record<FilterOption, number> = {
      All: searchMatchedCases.length,
      'Site of Service': 0,
      'Same Insurer': 0,
      'Cash Beats Insurance': 0,
      'Medicare Markup': 0,
      'Same Building': 0,
      'Same City': 0,
      'Flight Arbitrage': 0,
    };

    for (const entry of searchMatchedCases) {
      counts[entry.item.anomalyTag] = (counts[entry.item.anomalyTag] ?? 0) + 1;
    }

    return counts;
  }, [searchMatchedCases]);

  const matchingCases = useMemo(() => {
    const filtered =
      activeFilter === 'All'
        ? searchMatchedCases
        : searchMatchedCases.filter(
            (entry) => entry.item.anomalyTag === activeFilter,
          );

    return [...filtered].sort((a, b) => {
      if (sortBy === 'multiple') {
        if (b.spreadMultiple !== a.spreadMultiple) {
          return b.spreadMultiple - a.spreadMultiple;
        }
        return b.dollarGap - a.dollarGap;
      }
      if (b.dollarGap !== a.dollarGap) {
        return b.dollarGap - a.dollarGap;
      }
      return b.spreadMultiple - a.spreadMultiple;
    });
  }, [searchMatchedCases, activeFilter, sortBy]);

  const displayedCases = useMemo(
    () => matchingCases.slice(0, visibleCount),
    [matchingCases, visibleCount],
  );

  const remainingCount = Math.max(
    0,
    matchingCases.length - displayedCases.length,
  );
  const nextBatchSize = Math.min(PAGE_SIZE, remainingCount);
  const hasActiveConstraints =
    activeFilter !== 'All' || searchTokens.length > 0;

  function handleSearchChange(value: string) {
    setSearchQuery(value);
    setVisibleCount(PAGE_SIZE);
  }

  function handleFilterChange(option: FilterOption) {
    setActiveFilter(option);
    setVisibleCount(PAGE_SIZE);
  }

  function handleSortChange(option: SortOption) {
    setSortBy(option);
    setVisibleCount(PAGE_SIZE);
  }

  function handleResetAll() {
    setSearchQuery('');
    setActiveFilter('All');
    setVisibleCount(PAGE_SIZE);
  }

  const filterOptions: FilterOption[] = ['All', ...ANOMALY_TAGS];

  return (
    <section
      id={id}
      aria-labelledby="data-explorer-heading"
      className="scroll-mt-20 py-12 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Editorial Section Header */}
        <header className="border-b border-[#E5E0D5] pb-6 sm:pb-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-[#C92A2A] uppercase">
              <span
                className="inline-block h-1.5 w-1.5 rounded-full bg-[#C92A2A]"
                aria-hidden="true"
              />
              VERIFIED FILINGS LEDGER
            </p>
            <span className="font-mono text-xs tabular-nums text-[#5C5852]">
              Showing {displayedCases.length} of {matchingCases.length} verified
              disclosures
            </span>
          </div>

          <h2
            id="data-explorer-heading"
            className="mt-3 font-serif text-3xl font-semibold tracking-tight text-[#141413] sm:text-4xl"
          >
            Explore All Real Healthcare Disclosures
          </h2>

          <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-[#5C5852] sm:text-base">
            Every figure below comes from real U.S. hospitals, physician-owned
            ASCs, and independent practices (anonymized by facility type)—pulled
            directly from federally mandated CMS Hospital Price Transparency
            filings, official CMS Medicare provider datasets, or iFHP and
            Peterson-KFF international benchmarks. Search any facility type,
            city, procedure, or billing code to audit the source.
          </p>
        </header>

        {/* Search + Sort + Filter Toolbar */}
        <div className="mt-6 space-y-4 border-b border-[#E5E0D5] pb-5">
          {/* Row 1: Search Input & Sort Toggle */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Search Input */}
            <div className="relative w-full md:max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8C857B]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search facility type, city, procedure, or code..."
                aria-label="Search facility type, city, procedure, or billing code"
                className="w-full rounded-sm border border-[#E5E0D5] bg-[#FFFFFF] py-2 pr-9 pl-9 text-sm text-[#141413] placeholder:text-[#8C857B] focus:border-[#141413] focus:outline-none"
              />
              {searchQuery.length > 0 ? (
                <button
                  type="button"
                  onClick={() => handleSearchChange('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-sm p-0.5 text-[#5C5852] transition-colors hover:bg-[#FAF8F4] hover:text-[#141413]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            {/* Sort Segmented Control */}
            <div
              className="flex w-full flex-col gap-1.5 sm:w-auto sm:flex-row sm:items-center sm:gap-2"
              role="group"
              aria-label="Sort disclosures"
            >
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-[#5C5852] uppercase">
                <ArrowDownWideNarrow
                  className="h-3.5 w-3.5"
                  aria-hidden="true"
                />
                Sort
              </span>
              <div className="grid w-full grid-cols-2 rounded-sm border border-[#E5E0D5] bg-[#FFFFFF] p-0.5 sm:inline-flex sm:w-auto">
                <button
                  type="button"
                  aria-pressed={sortBy === 'multiple'}
                  onClick={() => handleSortChange('multiple')}
                  className={`cursor-pointer rounded-[2px] px-2.5 py-1.5 text-center text-xs font-medium whitespace-nowrap transition-colors sm:py-1 ${
                    sortBy === 'multiple'
                      ? 'bg-[#141413] text-[#FAF8F4]'
                      : 'text-[#5C5852] hover:text-[#141413]'
                  }`}
                >
                  Highest Spread Multiple
                </button>
                <button
                  type="button"
                  aria-pressed={sortBy === 'gap'}
                  onClick={() => handleSortChange('gap')}
                  className={`cursor-pointer rounded-[2px] px-2.5 py-1.5 text-center text-xs font-medium whitespace-nowrap transition-colors sm:py-1 ${
                    sortBy === 'gap'
                      ? 'bg-[#141413] text-[#FAF8F4]'
                      : 'text-[#5C5852] hover:text-[#141413]'
                  }`}
                >
                  Largest Dollar Gap
                </button>
              </div>
            </div>
          </div>

          {/* Row 2: Anomaly Filter Pills */}
          <div
            className="flex flex-wrap items-center gap-1.5 sm:gap-2"
            role="group"
            aria-label="Filter disclosures by pricing anomaly"
          >
            <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[11px] tracking-wider text-[#5C5852] uppercase">
              <Filter className="h-3.5 w-3.5" aria-hidden="true" />
              Filter
            </span>
            {filterOptions.map((option) => {
              const count = tagCounts[option] ?? 0;
              const isActive = activeFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleFilterChange(option)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'border-[#141413] bg-[#141413] text-[#FAF8F4]'
                      : 'border-[#E5E0D5] bg-[#FFFFFF] text-[#5C5852] hover:border-[#141413]/50 hover:text-[#141413]'
                  }`}
                >
                  <span>{option}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-[#FAF8F4]/75' : 'text-[#5C5852]/75'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
            {hasActiveConstraints ? (
              <button
                type="button"
                onClick={handleResetAll}
                className="ml-auto inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-medium text-[#5C5852] underline decoration-[#CFC7B8] underline-offset-4 transition-colors hover:text-[#141413]"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset
              </button>
            ) : null}
          </div>
        </div>

        {/* Compact Color Legend */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#5C5852]">
          <span className="font-mono text-[10px] font-semibold tracking-wider text-[#5C5852] uppercase">
            Bar Key:
          </span>
          {(
            [
              'benchmark',
              'cash',
              'international',
              'insurer',
              'sticker',
            ] as PriceRole[]
          ).map((role) => (
            <span key={role} className="inline-flex items-center gap-1.5">
              <span
                className={`inline-block h-2.5 w-2.5 rounded-[2px] ${getRoleDotColor(role)}`}
                aria-hidden="true"
              />
              <span>{ROLE_LABELS[role]}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#B45309]"
              aria-hidden="true"
            />
            <span>Peak Insurer Rate</span>
          </span>
        </div>

        {/* Disclosure Cards Grid */}
        {matchingCases.length === 0 ? (
          <div className="mt-8 rounded-sm border border-[#E5E0D5] bg-[#FFFFFF] px-6 py-12 text-center">
            <p className="font-serif text-xl text-[#141413]">
              No disclosures match your current search and filter.
            </p>
            <p className="mt-1.5 text-sm text-[#5C5852]">
              Try a broader facility type, city, procedure, or billing code—or
              view the full archive.
            </p>
            <button
              type="button"
              onClick={handleResetAll}
              className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#141413] bg-[#141413] px-3.5 py-2 text-xs font-medium text-[#FAF8F4] hover:bg-[#141413]/90"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Show All {cases.length} Disclosures
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              {displayedCases.map(
                ({
                  item,
                  sortedPrices,
                  minPrice,
                  maxPrice,
                  dollarGap,
                  spreadMultiple,
                }) => {
                  const isMultiplePrimary = sortBy === 'multiple';

                  return (
                    <article
                      key={item.id}
                      className="flex min-w-0 flex-col justify-between overflow-hidden rounded-sm border border-[#E5E0D5] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(20,20,19,0.03)] transition-colors hover:border-[#CFC7B8]"
                    >
                      <div className="p-5 sm:p-6">
                        {/* Top Metadata Strip: Billing Code + Anomaly Tag */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center rounded-[2px] border border-[#E5E0D5] bg-[#FAF8F4] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-[#141413] uppercase">
                              {item.billingCode}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase ${ANOMALY_BADGE_STYLES[item.anomalyTag]}`}
                            >
                              {item.anomalyTag}
                            </span>
                          </div>

                          {/* Headline Spread Callout */}
                          <div className="flex items-baseline gap-2 text-right font-mono tabular-nums">
                            {isMultiplePrimary ? (
                              <>
                                <span className="text-sm font-bold text-[#C92A2A]">
                                  {formatMultiple(spreadMultiple)} spread
                                </span>
                                <span className="text-[11px] text-[#5C5852]">
                                  {formatUSD(dollarGap)} gap
                                </span>
                              </>
                            ) : (
                              <>
                                <span className="text-sm font-bold text-[#C92A2A]">
                                  {formatUSD(dollarGap)} gap
                                </span>
                                <span className="text-[11px] text-[#5C5852]">
                                  {formatMultiple(spreadMultiple)} spread
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Hospital + Procedure Heading */}
                        <div className="mt-4">
                          <h3 className="font-serif text-xl leading-snug font-semibold text-[#141413]">
                            {item.procedure}
                          </h3>
                          <p className="mt-1 flex items-start gap-1.5 text-xs font-medium text-[#5C5852]">
                            <Building2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8C857B]"
                              aria-hidden="true"
                            />
                            <span className="min-w-0 break-words">
                              {item.hospital}
                              {item.city ? ` · ${item.city}` : ''}
                            </span>
                          </p>
                        </div>

                        {/* Proportional Horizontal Price Comparison Bars */}
                        <div
                          className="mt-5 space-y-3"
                          aria-label={`Price breakdown for ${item.procedure} at ${item.hospital}`}
                        >
                          {sortedPrices.map((point, idx) => {
                            const widthPct =
                              maxPrice > 0
                                ? Math.max(4, (point.amount / maxPrice) * 100)
                                : 0;
                            const multiple =
                              minPrice > 0 ? point.amount / minPrice : 1;
                            const isLowest = point.amount === minPrice;
                            const isHighest = point.amount === maxPrice;
                            const barColor = getRoleBarColor(
                              point.role,
                              isHighest,
                            );
                            const pillStyle = getRolePillStyle(
                              point.role,
                              isHighest,
                            );

                            return (
                              <div
                                key={`${item.id}-${point.label}-${idx}`}
                                className="space-y-1"
                              >
                                <div className="flex items-baseline justify-between gap-2 text-xs">
                                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                    <span
                                      className="max-w-full truncate font-medium text-[#141413]"
                                      title={point.label}
                                    >
                                      {point.label}
                                    </span>
                                    {point.sublabel ? (
                                      <span
                                        className="max-w-full truncate text-[11px] text-[#5C5852]"
                                        title={point.sublabel}
                                      >
                                        {point.sublabel}
                                      </span>
                                    ) : null}
                                    <span
                                      className={`inline-flex shrink-0 rounded-[2px] px-1.5 py-[1px] font-mono text-[9px] font-semibold tracking-wider uppercase ${pillStyle}`}
                                    >
                                      {ROLE_LABELS[point.role]}
                                    </span>
                                  </div>

                                  <div className="flex shrink-0 items-baseline gap-2 font-mono tabular-nums">
                                    <span
                                      className={`text-sm font-semibold ${
                                        isHighest && point.role === 'sticker'
                                          ? 'text-[#C92A2A]'
                                          : point.role === 'cash' ||
                                              point.role === 'international'
                                            ? 'text-[#1B7F5C]'
                                            : 'text-[#141413]'
                                      }`}
                                    >
                                      {formatUSD(point.amount)}
                                    </span>
                                    <span
                                      className={`w-10 text-right text-[11px] font-medium sm:w-11 ${
                                        isLowest
                                          ? 'text-[#5C5852]'
                                          : multiple >= 3
                                            ? 'text-[#C92A2A]'
                                            : multiple >= 2
                                              ? 'text-[#B45309]'
                                              : 'text-[#5C5852]'
                                      }`}
                                    >
                                      {isLowest
                                        ? '1.0×'
                                        : formatMultiple(multiple)}
                                    </span>
                                  </div>
                                </div>

                                {/* Bar Track */}
                                <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[#F2EEE6]">
                                  <div
                                    className={`h-full rounded-[2px] transition-all duration-300 ${barColor}`}
                                    style={{ width: `${widthPct}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Short Editorial Summary */}
                        <p className="mt-5 border-t border-dashed border-[#E5E0D5] pt-3.5 text-sm leading-relaxed text-[#5C5852]">
                          {item.summary}
                        </p>
                      </div>

                      {/* Clickable Source Citation Footer */}
                      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E0D5] bg-[#FAF8F4] px-5 py-3 text-xs sm:px-6">
                        <span
                          className="inline-flex min-w-0 items-center gap-1.5 text-[#5C5852]"
                          title={item.source.note}
                        >
                          <FileText
                            className="h-3.5 w-3.5 shrink-0 text-[#8C857B]"
                            aria-hidden="true"
                          />
                          <span className="truncate font-mono text-[11px]">
                            {item.source.publication} · {item.source.year}
                          </span>
                        </span>

                        <a
                          href={item.source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold tracking-wide text-[#141413] underline decoration-[#CFC7B8] underline-offset-4 transition-colors hover:text-[#C92A2A] hover:decoration-[#C92A2A]"
                        >
                          <span>Audit Source</span>
                          <ExternalLink
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        </a>
                      </footer>
                    </article>
                  );
                },
              )}
            </div>

            {/* Pagination / Incremental Reveal Footer */}
            <div className="mt-8 flex flex-col items-center justify-center gap-3 border-t border-[#E5E0D5] pt-6">
              <p className="font-mono text-xs tabular-nums text-[#5C5852]">
                Showing {displayedCases.length} of {matchingCases.length}{' '}
                verified disclosures
              </p>

              {remainingCount > 0 ? (
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-[#141413] bg-[#FFFFFF] px-5 py-2.5 font-mono text-xs font-semibold tracking-wide text-[#141413] transition-colors hover:bg-[#141413] hover:text-[#FAF8F4]"
                >
                  <span>Load {nextBatchSize} More</span>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
