import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, RotateCcw } from 'lucide-react';
import {
  ALL_CASES,
  ALL_GAME_ROUNDS,
  type GameRound,
} from './data/cases';
import {
  computeFinalReport,
  pickGameDeck,
  type RoundResult,
} from './lib/scoring';
import { LandingHero } from './components/LandingHero';
import { RoundView } from './components/RoundView';
import { ReceiptSummary } from './components/ReceiptSummary';
import { DataExplorer } from './components/DataExplorer';

type AppView = 'landing' | 'playing' | 'summary';

const DECK_SIZE = 5;

export function App() {
  const [view, setView] = useState<AppView>('landing');
  const [deck, setDeck] = useState<GameRound[]>([]);
  const [recentRoundIds, setRecentRoundIds] = useState<string[]>([]);
  const [currentRoundIndex, setCurrentRoundIndex] = useState<number>(0);
  const [results, setResults] = useState<RoundResult[]>([]);

  // Smooth scroll to top on view or round transition
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [view, currentRoundIndex]);

  const runningDollarMiss = useMemo(
    () => results.reduce((sum, r) => sum + r.dollarMiss, 0),
    [results],
  );

  const finalReport = useMemo(() => {
    if (results.length === 0) return null;
    return computeFinalReport(results);
  }, [results]);

  const handleStartGame = useCallback(() => {
    const nextDeck = pickGameDeck(ALL_GAME_ROUNDS, DECK_SIZE, recentRoundIds);
    const nextIds = nextDeck.map((r) => r.id);
    setDeck(nextDeck);
    setRecentRoundIds((prev) => {
      const combined = [...prev, ...nextIds];
      // Once the archive is nearly exhausted, keep just the latest deck so players never hit back-to-back repeats
      if (combined.length > ALL_GAME_ROUNDS.length - DECK_SIZE) {
        return nextIds;
      }
      return combined;
    });
    setResults([]);
    setCurrentRoundIndex(0);
    setView('playing');
  }, [recentRoundIds]);

  const handleResetToLanding = useCallback(() => {
    setResults([]);
    setCurrentRoundIndex(0);
    setView('landing');
  }, []);

  const handleCompleteRound = useCallback((roundResult: RoundResult) => {
    setResults((prev) => {
      const existingIdx = prev.findIndex(
        (r) => r.roundId === roundResult.roundId,
      );
      if (existingIdx !== -1) {
        const next = [...prev];
        next[existingIdx] = roundResult;
        return next;
      }
      return [...prev, roundResult];
    });
  }, []);

  const handleNextRound = useCallback(() => {
    if (currentRoundIndex >= deck.length - 1) {
      setView('summary');
    } else {
      setCurrentRoundIndex((idx) => idx + 1);
    }
  }, [currentRoundIndex, deck.length]);

  const handleScrollToExplorer = useCallback(() => {
    const el = document.getElementById('explorer');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const currentRound = deck[currentRoundIndex];

  return (
    <div className="min-h-screen text-[#141413] antialiased selection:bg-[#C92A2A]/15 selection:text-[#141413]">
      {/* Sticky Editorial Masthead Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E0D5] bg-[#FAF8F4]/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={handleResetToLanding}
            className="group flex min-w-0 shrink-0 cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413] sm:gap-2.5"
          >
            <span
              className="h-2 w-2 shrink-0 bg-[#C92A2A]"
              aria-hidden="true"
            />
            <span className="whitespace-nowrap font-serif text-base font-medium tracking-[-0.015em] text-[#141413] transition-colors group-hover:text-[#C92A2A] sm:text-xl">
              Billed Alive
            </span>
            <span className="hidden border-l border-[#E5E0D5] pl-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#5C5852] md:inline">
              U.S. Healthcare EOB Audit
            </span>
          </button>

          {view === 'summary' && (
            <nav
              aria-label="Primary"
              className="flex shrink-0 items-center gap-1.5 sm:gap-4"
            >
              <button
                type="button"
                onClick={handleScrollToExplorer}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap px-2 py-1.5 font-mono text-[11px] text-[#5C5852] transition-colors hover:text-[#141413] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413] sm:gap-1.5 sm:px-2.5 sm:text-xs"
              >
                <FileSpreadsheet
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  <span className="hidden sm:inline">Data </span>Explorer
                </span>
              </button>

              <button
                type="button"
                onClick={handleStartGame}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap bg-[#141413] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#FAF8F4] transition-colors hover:bg-[#2A2926] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C92A2A] sm:gap-1.5 sm:px-3 sm:text-xs"
              >
                <RotateCcw className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  5 New<span className="hidden sm:inline"> Cases</span>
                </span>
              </button>
            </nav>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main>
        {view === 'landing' && (
          <LandingHero
            totalCasesCount={ALL_GAME_ROUNDS.length}
            onStart={handleStartGame}
          />
        )}

        {view === 'playing' && currentRound && (
          <RoundView
            key={currentRound.id}
            round={currentRound}
            totalRounds={deck.length}
            runningDollarMiss={runningDollarMiss}
            isLastRound={currentRoundIndex === deck.length - 1}
            onCompleteRound={handleCompleteRound}
            onNextRound={handleNextRound}
          />
        )}

        {view === 'summary' && finalReport && (
          <div>
            <ReceiptSummary
              results={results}
              report={finalReport}
              onReplay={handleStartGame}
              onJumpToExplorer={handleScrollToExplorer}
            />

            <div className="mx-auto max-w-5xl px-4 sm:px-6">
              <div className="my-10 flex items-center gap-4">
                <div className="h-px flex-1 bg-[#E5E0D5]" />
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5C5852]">
                  FULL VERIFIED DATASET ({ALL_CASES.length} FILINGS)
                </span>
                <div className="h-px flex-1 bg-[#E5E0D5]" />
              </div>
            </div>

            <DataExplorer cases={ALL_CASES} id="explorer" />
          </div>
        )}
      </main>

      {/* Editorial Footer */}
      <footer className="mt-16 border-t border-[#E5E0D5] bg-[#FAF8F4]">
        <div className="mx-auto flex max-w-5xl flex-col justify-between gap-3 px-4 py-8 font-mono text-[11px] text-[#5C5852] sm:flex-row sm:items-center sm:px-6">
          <div>
            <span className="font-semibold text-[#141413]">
              BILLED ALIVE
            </span>{' '}
            · Built from public CMS Hospital Price Transparency MRFs, federal
            CMS Medicare hospital &amp; physician datasets, &amp; iFHP /
            Peterson-KFF reports · Anonymized by facility type.
          </div>
          <div>For journalism &amp; education only. Not medical or legal advice.</div>
        </div>
      </footer>
    </div>
  );
}

export default App;
