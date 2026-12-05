import { useEffect, useRef } from 'react';
import { Lock } from 'lucide-react';

export interface PriceSliderProps {
  rawDigits: string;
  targetLabel: string;
  onChangeDigits: (digits: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
}

const MAX_DIGITS = 7; // Up to $9,999,999

function sanitizeDigits(input: string): string {
  return input
    .replace(/\D/g, '')
    .replace(/^0+/, '')
    .slice(0, MAX_DIGITS);
}

export function PriceSlider({
  rawDigits,
  targetLabel,
  onChangeDigits,
  onSubmit,
  disabled = false,
}: PriceSliderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!disabled) {
      inputRef.current?.focus();
    }
  }, [disabled, targetLabel]);

  const formattedValue = rawDigits
    ? Number(rawDigits).toLocaleString('en-US')
    : '';
  const numericValue = rawDigits ? Number(rawDigits) : 0;
  const canSubmit = !disabled && numericValue >= 1;

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (canSubmit) {
      onSubmit();
    }
  };

  return (
    <form onSubmit={handleFormSubmit} noValidate>
      {/* Quiet Centered Target Label */}
      <label
        htmlFor="eob-dollar-estimate"
        className="block text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[#5C5852]"
      >
        Your estimate ·{' '}
        <span className="font-medium text-[#141413]">{targetLabel}</span>
      </label>

      {/* Authentic Hospital EOB Dollar Entry Field */}
      <div className="mt-4 flex items-center border-2 border-[#E5E0D5] bg-[#FAF8F4]/60 px-4 py-3.5 transition-colors focus-within:border-[#141413] focus-within:bg-white sm:px-6 sm:py-4">
        <span
          className="select-none pr-2 font-mono text-4xl font-medium text-[#5C5852] sm:text-5xl"
          aria-hidden="true"
        >
          $
        </span>
        <input
          ref={inputRef}
          id="eob-dollar-estimate"
          type="text"
          inputMode="numeric"
          pattern="[0-9,]*"
          autoComplete="off"
          enterKeyHint="done"
          placeholder="0"
          disabled={disabled}
          value={formattedValue}
          onChange={(e) => onChangeDigits(sanitizeDigits(e.target.value))}
          aria-label={`Your dollar estimate for ${targetLabel}`}
          className="w-full min-w-0 bg-transparent font-mono text-4xl font-semibold tracking-tight tabular-nums text-[#141413] placeholder:text-[#D5CFC2] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:text-5xl"
        />
        <span className="hidden shrink-0 pl-3 font-mono text-[10px] uppercase tracking-[0.12em] text-[#5C5852] sm:inline">
          USD
        </span>
      </div>

      {/* Clean Helper Cue */}
      <p className="mt-2.5 text-center font-mono text-[11px] text-[#5C5852]">
        Enter your best estimate in dollars · Press{' '}
        <kbd className="border border-[#E5E0D5] bg-[#FAF8F4] px-1.5 py-0.5 text-[10px] text-[#141413]">
          Enter
        </kbd>{' '}
        to lock in
      </p>

      {/* Primary Dark Ink Submit CTA */}
      <div className="mt-6">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-2.5 bg-[#141413] px-6 py-4 text-sm font-medium tracking-[0.01em] text-[#FAF8F4] transition-colors hover:bg-[#2A2926] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C92A2A] disabled:cursor-not-allowed disabled:bg-[#141413]/35"
        >
          <Lock className="h-4 w-4" aria-hidden="true" />
          <span>Lock In Estimate</span>
        </button>
      </div>
    </form>
  );
}
