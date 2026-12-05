import type { GameRound } from '../data/cases';

export type AccuracyEmoji = '🟩' | '🟨' | '🟧' | '🟥';

export interface RoundResult {
  roundId: string;
  roundNumber: number;
  procedure: string;
  hospital: string;
  targetLabel: string;
  guess: number;
  actual: number;
  dollarMiss: number;
  signedDiff: number;
  percentError: number;
  emoji: AccuracyEmoji;
  trapPickedCorrectly?: boolean;
}

export interface PatientTier {
  title: string;
  stampCode: string;
  summary: string;
}

export interface FinalReport {
  totalDollarMiss: number;
  totalSignedDiff: number;
  averagePercentError: number;
  underestimatedCount: number;
  tier: PatientTier;
  emojiStrip: string;
}

export function formatUSD(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = Math.abs(rounded).toLocaleString('en-US');
  return rounded < 0 ? `-$${formatted}` : `$${formatted}`;
}

function getAccuracyEmoji(percentError: number): AccuracyEmoji {
  if (percentError <= 15) return '🟩';
  if (percentError <= 40) return '🟨';
  if (percentError <= 75) return '🟧';
  return '🟥';
}

function getPatientTier(totalDollarMiss: number): PatientTier {
  if (totalDollarMiss < 5000) {
    return {
      title: 'Hospital CFO',
      stampCode: 'AUDIT TIER 01 // INSIDER',
      summary: 'You know exactly how broken the chargemaster is.',
    };
  }
  if (totalDollarMiss < 15000) {
    return {
      title: 'Seasoned Deductible Survivor',
      stampCode: 'AUDIT TIER 02 // BATTLE-TESTED',
      summary: 'You have clearly contested at least one itemized hospital bill in your life.',
    };
  }
  if (totalDollarMiss < 30000) {
    return {
      title: 'Optimistic Policyholder',
      stampCode: 'AUDIT TIER 03 // IN-NETWORK',
      summary: 'You still believe “negotiated rate” means a discount.',
    };
  }
  if (totalDollarMiss < 50000) {
    return {
      title: 'Sweet Summer Child',
      stampCode: 'AUDIT TIER 04 // HIGH-DEDUCTIBLE',
      summary: 'You assumed hospital pricing follows the laws of supply and demand.',
    };
  }
  return {
    title: 'Blissfully Unbilled',
    stampCode: 'AUDIT TIER 05 // OUT-OF-NETWORK',
    summary: 'Please sit down before opening your next Explanation of Benefits.',
  };
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isFlagshipVarietyCase(round: GameRound): boolean {
  return (
    round.anomalyTag === 'Same Insurer' ||
    round.anomalyTag === 'Cash Beats Insurance' ||
    round.anomalyTag === 'Flight Arbitrage' ||
    Boolean(round.binaryTrap) ||
    Boolean(round.flightBreakdown)
  );
}

/**
 * Deals a fresh, diverse deck of `count` unique GameRounds from `pool`,
 * excluding `recentIds` whenever enough unseen rounds remain, and avoiding
 * duplicate neutralCategory, hospital, or procedure within a single game.
 */
export function pickGameDeck(
  pool: GameRound[],
  count = 5,
  recentIds: string[] = [],
): GameRound[] {
  if (pool.length === 0 || count <= 0) return [];

  const targetCount = Math.min(count, pool.length);
  const recentSet = new Set(recentIds);
  const freshPool = pool.filter((r) => !recentSet.has(r.id));
  const fallbackPool = pool.filter((r) => recentSet.has(r.id));

  const primary = freshPool.length >= targetCount ? freshPool : freshPool;
  const secondary = freshPool.length >= targetCount ? [] : fallbackPool;

  const picked: GameRound[] = [];
  const pickedIds = new Set<string>();
  const usedCategories = new Set<string>();
  const usedHospitals = new Set<string>();
  const usedProcedures = new Set<string>();

  const norm = (s: string) => s.trim().toLowerCase();

  const tryPick = (
    candidates: GameRound[],
    predicate: (r: GameRound) => boolean,
  ): boolean => {
    for (const candidate of candidates) {
      if (pickedIds.has(candidate.id)) continue;
      if (!predicate(candidate)) continue;
      picked.push(candidate);
      pickedIds.add(candidate.id);
      usedCategories.add(norm(candidate.neutralCategory));
      usedHospitals.add(norm(candidate.hospital));
      usedProcedures.add(norm(candidate.procedure));
      return true;
    }
    return false;
  };

  const shuffledPrimary = shuffle(primary);
  const shuffledSecondary = shuffle(secondary);

  // Ensure at least 1 flagship/cash/insurer/international case when available for great pacing
  const flagshipPrimary = shuffledPrimary.filter(isFlagshipVarietyCase);
  if (flagshipPrimary.length > 0 && picked.length < targetCount) {
    tryPick(flagshipPrimary, () => true);
  }

  // Ensure at least 1 'Site of Service' (ASC / Independent Practice / Imaging vs. HOPD) case when available
  const siteOfServicePrimary = shuffledPrimary.filter(
    (r) => r.anomalyTag === 'Site of Service',
  );
  if (siteOfServicePrimary.length > 0 && picked.length < targetCount) {
    const pickedSos =
      tryPick(
        siteOfServicePrimary,
        (r) =>
          !usedCategories.has(norm(r.neutralCategory)) &&
          !usedHospitals.has(norm(r.hospital)) &&
          !usedProcedures.has(norm(r.procedure)),
      ) ||
      tryPick(
        siteOfServicePrimary,
        (r) => !usedHospitals.has(norm(r.hospital)) && !usedProcedures.has(norm(r.procedure)),
      ) ||
      tryPick(siteOfServicePrimary, () => true);
    void pickedSos;
  }

  // Prefer general hospital cases next so every game balances hospital, site-of-service, and flagship variety
  const orderedPrimary = [
    ...shuffledPrimary.filter(
      (r) => !isFlagshipVarietyCase(r) && r.anomalyTag !== 'Site of Service',
    ),
    ...siteOfServicePrimary,
    ...flagshipPrimary,
  ];

  const candidateStages = [orderedPrimary, shuffledSecondary];
  const diversityPredicates: Array<(r: GameRound) => boolean> = [
    (r) =>
      !usedCategories.has(norm(r.neutralCategory)) &&
      !usedHospitals.has(norm(r.hospital)) &&
      !usedProcedures.has(norm(r.procedure)),
    (r) => !usedHospitals.has(norm(r.hospital)) && !usedProcedures.has(norm(r.procedure)),
    (r) => !usedHospitals.has(norm(r.hospital)),
    () => true,
  ];

  for (const stage of candidateStages) {
    if (picked.length >= targetCount) break;
    for (const pred of diversityPredicates) {
      while (picked.length < targetCount && tryPick(stage, pred)) {
        // keep picking while matching this diversity tier
      }
      if (picked.length >= targetCount) break;
    }
  }

  // Shuffle final order, keeping any international flight-breakdown case at the end as a natural finale
  const shuffledPicked = shuffle(picked);
  const finaleIdx = shuffledPicked.findIndex((r) => Boolean(r.flightBreakdown));
  if (finaleIdx !== -1 && finaleIdx !== shuffledPicked.length - 1) {
    const [finale] = shuffledPicked.splice(finaleIdx, 1);
    shuffledPicked.push(finale);
  }

  return shuffledPicked.map((round, index) => ({
    ...round,
    roundNumber: index + 1,
  }));
}

export function evaluateRound(
  round: GameRound,
  guess: number,
  trapPickedCorrectly?: boolean,
): RoundResult {
  const roundedGuess = Math.round(guess);
  const actual = round.targetPrice;
  const signedDiff = roundedGuess - actual;
  const dollarMiss = Math.abs(signedDiff);
  const percentError =
    actual === 0 ? 0 : Math.round((dollarMiss / Math.abs(actual)) * 1000) / 10;
  const emoji = getAccuracyEmoji(percentError);

  const result: RoundResult = {
    roundId: round.id,
    roundNumber: round.roundNumber,
    procedure: round.procedure,
    hospital: round.hospital,
    targetLabel: round.targetLabel,
    guess: roundedGuess,
    actual,
    dollarMiss,
    signedDiff,
    percentError,
    emoji,
  };

  if (trapPickedCorrectly !== undefined) {
    result.trapPickedCorrectly = trapPickedCorrectly;
  }

  return result;
}

export function computeFinalReport(results: RoundResult[]): FinalReport {
  const totalDollarMiss = results.reduce((sum, r) => sum + r.dollarMiss, 0);
  const totalSignedDiff = results.reduce((sum, r) => sum + r.signedDiff, 0);
  const averagePercentError =
    results.length === 0
      ? 0
      : Math.round(
          (results.reduce((sum, r) => sum + r.percentError, 0) / results.length) * 10,
        ) / 10;
  const underestimatedCount = results.filter((r) => r.signedDiff < 0).length;
  const emojiStrip = results.map((r) => r.emoji).join('');
  const tier = getPatientTier(totalDollarMiss);

  return {
    totalDollarMiss,
    totalSignedDiff,
    averagePercentError,
    underestimatedCount,
    tier,
    emojiStrip,
  };
}

export function buildShareText(results: RoundResult[], report: FinalReport): string {
  const roundLines = results.map((r) => {
    const direction =
      r.signedDiff === 0 ? 'exact!' : `off by ${formatUSD(r.dollarMiss)}`;
    return `${r.roundNumber}. ${r.procedure} ${r.emoji} (${direction})`;
  });

  return [
    'BILLED ALIVE — Hospital EOB Audit',
    report.emojiStrip,
    '',
    `Total Dollar Miss: ${formatUSD(report.totalDollarMiss)}`,
    `Patient Tier: ${report.tier.title}`,
    '',
    ...roundLines,
    '',
    '100% real CMS hospital price filings & iFHP benchmarks.',
  ].join('\n');
}
