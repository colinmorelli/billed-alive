import { ArrowRight } from 'lucide-react';

export interface LandingHeroProps {
  totalCasesCount: number;
  onStart: () => void;
}

export function LandingHero({ totalCasesCount, onStart }: LandingHeroProps) {
  return (
    <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
      {/* Unified Editorial EOB Cover Sheet */}
      <div className="border border-[#E5E0D5] bg-white px-6 py-9 shadow-[0_1px_2px_rgba(20,20,19,0.03)] sm:px-12 sm:py-14">
        {/* Clinical Red Rubber Stamp */}
        <div className="mb-6">
          <span className="inline-block -rotate-1 border-2 border-[#C92A2A] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C92A2A] sm:text-[11px]">
            PATIENT STATEMENT · REAL CMS FILINGS
          </span>
        </div>

        {/* Focal Point #1: Masthead Headline */}
        <h1 className="font-serif text-5xl font-medium leading-[1.04] tracking-[-0.02em] text-[#141413] sm:text-6xl">
          Billed Alive
        </h1>

        {/* Concise Premise */}
        <p className="mt-4 text-base leading-relaxed text-[#5C5852] sm:text-lg sm:leading-relaxed">
          Same procedure. Wildly different bills. Estimate 5 randomized cases
          drawn from{' '}
          <span className="font-medium text-[#141413]">
            {totalCasesCount} real disclosures across U.S. hospitals, surgery
            centers, and independent practices
          </span>
          —anonymized by facility type and pulled straight from public federal
          CMS filings and international benchmarks.
        </p>

        {/* Clean Hairline-Ruled Inline Ledger (No Nested Boxes) */}
        <div className="mt-8 grid grid-cols-3 gap-4 border-y border-[#E5E0D5] py-4">
          <div>
            <div className="font-mono text-xl font-semibold tabular-nums text-[#141413] sm:text-2xl">
              5
            </div>
            <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5852] sm:text-[11px]">
              Cases / Game
            </div>
          </div>

          <div>
            <div className="font-mono text-xl font-semibold tabular-nums text-[#141413] sm:text-2xl">
              {totalCasesCount}
            </div>
            <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5852] sm:text-[11px]">
              Real Filings
            </div>
          </div>

          <div>
            <div className="font-mono text-xl font-semibold tabular-nums text-[#141413] sm:text-2xl">
              ~60s
            </div>
            <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[#5C5852] sm:text-[11px]">
              To Audit
            </div>
          </div>
        </div>

        {/* Focal Point #2: Single Pure Primary CTA */}
        <div className="mt-8">
          <button
            type="button"
            onClick={onStart}
            className="group inline-flex w-full cursor-pointer items-center justify-center gap-2.5 bg-[#141413] px-7 py-4 text-sm font-medium tracking-[0.01em] text-[#FAF8F4] transition-colors hover:bg-[#2A2926] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C92A2A] sm:w-auto"
          >
            <span>Start the 5-Round Audit</span>
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Quiet Editorial Provenance Footnote */}
      <p className="mt-5 text-center font-mono text-[11px] leading-relaxed text-[#5C5852]">
        100% real data from federal CMS Hospital Price Transparency MRFs,
        Medicare Inpatient, Outpatient &amp; Physician Public Use Files, and
        iFHP / Peterson-KFF benchmarks. Facilities are anonymized by facility
        type.
      </p>
    </section>
  );
}
