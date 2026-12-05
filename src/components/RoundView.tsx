import { Fragment, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { GameRound } from '../data/cases';
import {
  evaluateRound,
  formatUSD,
  type RoundResult,
} from '../lib/scoring';
import { PriceSlider } from './PriceSlider';
import { DisparityReveal } from './DisparityReveal';

export interface RoundViewProps {
  round: GameRound;
  totalRounds: number;
  runningDollarMiss: number;
  isLastRound: boolean;
  onCompleteRound: (result: RoundResult) => void;
  onNextRound: () => void;
}

type RoundPhase = 'trap' | 'guess' | 'reveal';

function renderQuestionWithHighlightedAnchor(
  question: string,
  anchorPrice: number,
) {
  const formatted = formatUSD(anchorPrice);
  if (!question.includes(formatted)) {
    return { node: question, hasInlineAnchor: false };
  }
  const parts = question.split(formatted);
  return {
    hasInlineAnchor: true,
    node: parts.map((part, idx) => (
      <Fragment key={idx}>
        {part}
        {idx < parts.length - 1 && (
          <strong className="font-mono font-semibold text-[#141413]">
            {formatted}
          </strong>
        )}
      </Fragment>
    )),
  };
}

export function RoundView({
  round,
  totalRounds,
  runningDollarMiss,
  isLastRound,
  onCompleteRound,
  onNextRound,
}: RoundViewProps) {
  const [phase, setPhase] = useState<RoundPhase>(
    round.binaryTrap ? 'trap' : 'guess',
  );
  const [selectedTrapId, setSelectedTrapId] = useState<string | null>(null);
  const [rawDigits, setRawDigits] = useState<string>('');
  const [result, setResult] = useState<RoundResult | null>(null);

  const numericGuess = rawDigits ? Number(rawDigits) : 0;

  const trapPickedCorrectly =
    round.binaryTrap && selectedTrapId !== null
      ? selectedTrapId === round.binaryTrap.correctId
      : undefined;

  const handleSelectTrap = (optionId: string) => {
    if (selectedTrapId !== null) return;
    setSelectedTrapId(optionId);
    setPhase('guess');
  };

  const handleLockIn = useCallback(() => {
    if (phase !== 'guess' || numericGuess < 1) return;
    const evaluated = evaluateRound(round, numericGuess, trapPickedCorrectly);
    setResult(evaluated);
    setPhase('reveal');
    onCompleteRound(evaluated);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [phase, round, numericGuess, trapPickedCorrectly, onCompleteRound]);

  // Keyboard Enter advances from reveal (and submits guess if focus is outside the input/button)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'BUTTON' ||
          target.tagName === 'A' ||
          target.tagName === 'INPUT')
      ) {
        return;
      }
      if (phase === 'guess' && numericGuess >= 1) {
        e.preventDefault();
        handleLockIn();
      } else if (phase === 'reveal') {
        e.preventDefault();
        onNextRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, numericGuess, handleLockIn, onNextRound]);

  const { node: highlightedQuestion, hasInlineAnchor } =
    renderQuestionWithHighlightedAnchor(round.promptQuestion, round.anchorPrice);

  return (
    <section className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
      {/* Quiet Unboxed Top Progress Bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between gap-3 font-mono text-xs text-[#5C5852]">
          <span className="tabular-nums">
            Case {round.roundNumber} of {totalRounds}
          </span>
          {runningDollarMiss > 0 && (
            <span className="tabular-nums">
              Miss so far: {formatUSD(runningDollarMiss)}
            </span>
          )}
        </div>

        <div
          className="mt-2 grid gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${totalRounds}, minmax(0, 1fr))`,
          }}
          aria-label={`Case ${round.roundNumber} of ${totalRounds}`}
        >
          {Array.from({ length: totalRounds }, (_, idx) => {
            const stepNum = idx + 1;
            const isDone =
              stepNum < round.roundNumber ||
              (stepNum === round.roundNumber && phase === 'reveal');
            const isCurrent =
              stepNum === round.roundNumber && phase !== 'reveal';
            return (
              <span
                key={stepNum}
                className={`h-1 transition-colors ${
                  isCurrent
                    ? 'bg-[#C92A2A]'
                    : isDone
                      ? 'bg-[#141413]'
                      : 'bg-[#E5E0D5]'
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Single Unified Paper Stage */}
      <div className="border border-[#E5E0D5] bg-white px-5 py-6 shadow-[0_1px_2px_rgba(20,20,19,0.03)] sm:px-10 sm:py-9">
        {phase !== 'reveal' ? (
          <div>
            {/* Neutral Category Eyebrow (STRICTLY spoiler-free) */}
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#5C5852]">
              {round.neutralCategory}
            </div>

            {/* Quiet 1-Line Facility & Code Context */}
            <div className="mt-1.5 text-xs text-[#5C5852]">
              <span className="font-medium text-[#141413]">
                {round.hospital}
              </span>
              <span className="mx-1.5 text-[#E5E0D5]" aria-hidden="true">
                ·
              </span>
              <span>{round.city}</span>
              <span className="mx-1.5 text-[#E5E0D5]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-[11px]">{round.billingCode}</span>
            </div>

            {/* Focal Point #1: Serif Headline + Clean Prompt Question */}
            <h2 className="mt-4 font-serif text-3xl font-medium leading-[1.12] tracking-[-0.015em] text-[#141413] sm:text-4xl">
              {round.promptTitle}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#141413]/85 sm:text-[17px]">
              {highlightedQuestion}
            </p>
            {!hasInlineAnchor && (
              <p className="mt-2 font-mono text-xs tabular-nums text-[#5C5852]">
                {round.anchorLabel}:{' '}
                <strong className="font-semibold text-[#141413]">
                  {formatUSD(round.anchorPrice)}
                </strong>
              </p>
            )}

            {/* Hairline Divider into Focal Point #2 (Interactive Zone) */}
            <div className="my-6 border-t border-[#E5E0D5] sm:my-7" />

            {/* Optional Binary Trap Step (Step 1 of 2) */}
            {round.binaryTrap && (
              <div className={phase === 'guess' ? 'mb-7' : ''}>
                <p className="text-sm font-medium text-[#141413] sm:text-base">
                  {round.binaryTrap.question}
                </p>

                <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[round.binaryTrap.optionA, round.binaryTrap.optionB].map(
                    (option) => {
                      const isSelected = selectedTrapId === option.id;
                      const isCorrectOption =
                        option.id === round.binaryTrap?.correctId;
                      const isAnswered = selectedTrapId !== null;

                      let cardStyle =
                        'border-[#E5E0D5] bg-[#FAF8F4]/50 hover:border-[#141413] hover:bg-white cursor-pointer';
                      if (isAnswered) {
                        if (isCorrectOption) {
                          cardStyle =
                            'border-[#1B7F5C] bg-[#1B7F5C]/[0.06] cursor-default';
                        } else if (isSelected) {
                          cardStyle =
                            'border-[#C92A2A] bg-[#C92A2A]/[0.06] cursor-default';
                        } else {
                          cardStyle =
                            'border-[#E5E0D5] bg-[#FAF8F4]/30 opacity-55 cursor-default';
                        }
                      }

                      return (
                        <button
                          key={option.id}
                          type="button"
                          disabled={isAnswered}
                          onClick={() => handleSelectTrap(option.id)}
                          className={`flex flex-col items-start border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413] ${cardStyle}`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#141413]">
                              {option.label}
                            </span>
                            {isAnswered && isCorrectOption && (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-[#1B7F5C]"
                                aria-hidden="true"
                              />
                            )}
                            {isAnswered && isSelected && !isCorrectOption && (
                              <AlertTriangle
                                className="h-4 w-4 shrink-0 text-[#C92A2A]"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <span className="mt-1 text-xs text-[#5C5852]">
                            {option.sublabel}
                          </span>
                        </button>
                      );
                    },
                  )}
                </div>

                {/* Inline Feedback Strip once trap answered */}
                {selectedTrapId !== null && (
                  <div
                    className={`mt-4 border-l-2 py-2 pl-3.5 text-sm ${
                      trapPickedCorrectly
                        ? 'border-[#1B7F5C]'
                        : 'border-[#C92A2A]'
                    }`}
                  >
                    <div
                      className={`font-mono text-[10px] font-semibold uppercase tracking-[0.12em] ${
                        trapPickedCorrectly
                          ? 'text-[#1B7F5C]'
                          : 'text-[#C92A2A]'
                      }`}
                    >
                      {trapPickedCorrectly
                        ? 'Correct — you spotted it'
                        : 'Plot twist — here is the catch'}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-[#5C5852]">
                      {round.binaryTrap.revealNote}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Typed Dollar Estimate (Dead-Center Interactive Zone) */}
            {phase === 'guess' && (
              <PriceSlider
                rawDigits={rawDigits}
                targetLabel={round.targetLabel}
                onChangeDigits={setRawDigits}
                onSubmit={handleLockIn}
              />
            )}
          </div>
        ) : (
          result && (
            <DisparityReveal
              round={round}
              result={result}
              totalRounds={totalRounds}
              isLastRound={isLastRound}
              onNext={onNextRound}
            />
          )
        )}
      </div>
    </section>
  );
}
