import { describe, it, expect } from 'vitest';
import { ALL_CASES, ALL_GAME_ROUNDS, FLAGSHIP_ROUNDS, GAME_ROUNDS } from '../../data/cases';
import {
  buildShareText,
  computeFinalReport,
  evaluateRound,
  formatUSD,
  pickGameDeck,
  type RoundResult,
} from '../scoring';

describe('formatUSD', () => {
  it('formats positive integers with commas and dollar sign', () => {
    expect(formatUSD(0)).toBe('$0');
    expect(formatUSD(782)).toBe('$782');
    expect(formatUSD(4029)).toBe('$4,029');
    expect(formatUSD(60584)).toBe('$60,584');
  });

  it('formats negative values with leading minus sign', () => {
    expect(formatUSD(-1250)).toBe('-$1,250');
  });

  it('rounds fractional dollar figures to nearest integer', () => {
    expect(formatUSD(1093.4)).toBe('$1,093');
    expect(formatUSD(1093.6)).toBe('$1,094');
  });
});

describe('evaluateRound', () => {
  const round1 = GAME_ROUNDS[0]; // targetPrice = 4029

  it('handles exact guesses with zero miss and green emoji', () => {
    const res = evaluateRound(round1, 4029);
    expect(res.dollarMiss).toBe(0);
    expect(res.signedDiff).toBe(0);
    expect(res.percentError).toBe(0);
    expect(res.emoji).toBe('🟩');
    expect(res.roundId).toBe(round1.id);
    expect(res.roundNumber).toBe(1);
    expect(res.trapPickedCorrectly).toBeUndefined();
  });

  it('assigns accuracy emojis across exact percentage error bands', () => {
    // 15% of 4029 = 604.35 -> miss of 604 is 15.0% -> 🟩
    expect(evaluateRound(round1, 4029 - 604).emoji).toBe('🟩');
    // 15.1% -> 🟨 (miss of 609 is 15.1%)
    expect(evaluateRound(round1, 4029 - 609).emoji).toBe('🟨');
    // 40% of 4029 = 1611.6 -> miss of 1611 is 40.0% -> 🟨
    expect(evaluateRound(round1, 4029 - 1611).emoji).toBe('🟨');
    // >40% -> 🟧 (miss of 1616 is 40.1%)
    expect(evaluateRound(round1, 4029 - 1616).emoji).toBe('🟧');
    // 75% of 4029 = 3021.75 -> miss of 3021 is 75.0% -> 🟧
    expect(evaluateRound(round1, 4029 - 3021).emoji).toBe('🟧');
    // >75% -> 🟥 (miss of 3026 is 75.1%)
    expect(evaluateRound(round1, 4029 - 3026).emoji).toBe('🟥');
  });

  it('tracks signed direction for under-guesses and over-guesses', () => {
    const under = evaluateRound(round1, 2000);
    expect(under.signedDiff).toBe(-2029);
    expect(under.dollarMiss).toBe(2029);

    const over = evaluateRound(round1, 5500);
    expect(over.signedDiff).toBe(1471);
    expect(over.dollarMiss).toBe(1471);
  });

  it('records binary trap outcomes when passed', () => {
    const round2 = GAME_ROUNDS[1];
    expect(evaluateRound(round2, 2000, true).trapPickedCorrectly).toBe(true);
    expect(evaluateRound(round2, 2000, false).trapPickedCorrectly).toBe(false);
  });
});

describe('computeFinalReport', () => {
  function makeResultWithMiss(miss: number, signedDiff = -miss): RoundResult {
    return {
      roundId: 'test',
      roundNumber: 1,
      procedure: 'Test Procedure',
      hospital: 'Test Hospital',
      targetLabel: 'Test Payer',
      guess: 1000,
      actual: 1000 - signedDiff,
      dollarMiss: miss,
      signedDiff,
      percentError: 25,
      emoji: '🟨',
    };
  }

  it('aggregates total miss, signed diff, average percent error, underestimated count, and emoji strip', () => {
    const results: RoundResult[] = [
      evaluateRound(GAME_ROUNDS[0], 3900), // under by 129, 3.2%, 🟩
      evaluateRound(GAME_ROUNDS[1], 1500, true), // under by 644, 30.0%, 🟨
      evaluateRound(GAME_ROUNDS[2], 1000), // under by 1455, 59.3%, 🟧
      evaluateRound(GAME_ROUNDS[3], 10000), // under by 50584, 83.5%, 🟥
      evaluateRound(GAME_ROUNDS[4], 10000), // over by 3313, 49.5%, 🟧
    ];

    const report = computeFinalReport(results);
    expect(report.totalDollarMiss).toBe(129 + 644 + 1455 + 50584 + 3313);
    expect(report.totalSignedDiff).toBe(-129 - 644 - 1455 - 50584 + 3313);
    expect(report.underestimatedCount).toBe(4);
    expect(report.emojiStrip).toBe('🟩🟨🟧🟥🟧');
    expect(report.averagePercentError).toBeCloseTo((3.2 + 30.0 + 59.3 + 83.5 + 49.5) / 5, 1);
    expect(report.tier.title).toBe('Blissfully Unbilled');
  });

  it('assigns exact satirical Patient Tier boundaries', () => {
    expect(computeFinalReport([makeResultWithMiss(0)]).tier.title).toBe('Hospital CFO');
    expect(computeFinalReport([makeResultWithMiss(4999)]).tier.title).toBe('Hospital CFO');
    expect(computeFinalReport([makeResultWithMiss(5000)]).tier.title).toBe(
      'Seasoned Deductible Survivor',
    );
    expect(computeFinalReport([makeResultWithMiss(14999)]).tier.title).toBe(
      'Seasoned Deductible Survivor',
    );
    expect(computeFinalReport([makeResultWithMiss(15000)]).tier.title).toBe(
      'Optimistic Policyholder',
    );
    expect(computeFinalReport([makeResultWithMiss(29999)]).tier.title).toBe(
      'Optimistic Policyholder',
    );
    expect(computeFinalReport([makeResultWithMiss(30000)]).tier.title).toBe('Sweet Summer Child');
    expect(computeFinalReport([makeResultWithMiss(49999)]).tier.title).toBe('Sweet Summer Child');
    expect(computeFinalReport([makeResultWithMiss(50000)]).tier.title).toBe('Blissfully Unbilled');
  });
});

describe('buildShareText', () => {
  it('formats a compact Wordle-style shareable audit summary', () => {
    const results = GAME_ROUNDS.map((round) => evaluateRound(round, round.targetPrice));
    const report = computeFinalReport(results);
    const text = buildShareText(results, report);

    expect(text).toContain('BILLED ALIVE');
    expect(text).toContain('🟩🟩🟩🟩🟩');
    expect(text).toContain('$0');
    expect(text).toContain('Hospital CFO');
    expect(text).toContain('1. MRI Scan');
    expect(text).toContain('5. Total Knee Replacement');
  });
});

describe('pickGameDeck', () => {
  it('returns 5 unique, diverse, cleanly renumbered rounds without mutating the source pool', () => {
    const originalNumbers = ALL_GAME_ROUNDS.map((r) => r.roundNumber);
    const deck = pickGameDeck(ALL_GAME_ROUNDS, 5);

    expect(deck).toHaveLength(5);
    expect(deck.map((r) => r.roundNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(new Set(deck.map((r) => r.id)).size).toBe(5);
    expect(new Set(deck.map((r) => r.neutralCategory.toLowerCase())).size).toBe(5);
    expect(new Set(deck.map((r) => r.hospital.toLowerCase())).size).toBe(5);
    expect(new Set(deck.map((r) => r.procedure.toLowerCase())).size).toBe(5);
    expect(ALL_GAME_ROUNDS.map((r) => r.roundNumber)).toEqual(originalNumbers);
  });

  it('excludes recentIds across consecutive deals while unseen rounds remain', () => {
    const seen = new Set<string>();
    for (let deal = 0; deal < 10; deal++) {
      const deck = pickGameDeck(ALL_GAME_ROUNDS, 5, Array.from(seen));
      expect(deck).toHaveLength(5);
      for (const round of deck) {
        expect(seen.has(round.id)).toBe(false);
        seen.add(round.id);
      }
    }
    expect(seen.size).toBe(50);
  });

  it('includes at least 1 Site of Service round when unseen Site of Service cases exist', () => {
    for (let trial = 0; trial < 10; trial++) {
      const deck = pickGameDeck(ALL_GAME_ROUNDS, 5);
      expect(deck.some((r) => r.anomalyTag === 'Site of Service')).toBe(true);
    }
  });

  it('gracefully refills from recentIds when fewer than count unseen rounds remain', () => {
    const almostAllIds = ALL_GAME_ROUNDS.slice(0, ALL_GAME_ROUNDS.length - 2).map((r) => r.id);
    const deck = pickGameDeck(ALL_GAME_ROUNDS, 5, almostAllIds);

    expect(deck).toHaveLength(5);
    expect(new Set(deck.map((r) => r.id)).size).toBe(5);
    expect(deck.map((r) => r.roundNumber)).toEqual([1, 2, 3, 4, 5]);
    // Both remaining unseen rounds should be included before falling back to recentIds
    const unseenIds = ALL_GAME_ROUNDS.slice(ALL_GAME_ROUNDS.length - 2).map((r) => r.id);
    for (const id of unseenIds) {
      expect(deck.some((r) => r.id === id)).toBe(true);
    }
  });
});

describe('verified dataset integrity', () => {
  it('contains >= 145 playable real scenarios, >= 40 Site of Service cases, 8 flagship rounds, and unique ids/slugs', () => {
    expect(GAME_ROUNDS).toHaveLength(5);
    expect(FLAGSHIP_ROUNDS).toHaveLength(8);
    expect(ALL_GAME_ROUNDS.length).toBeGreaterThanOrEqual(145);
    expect(ALL_CASES).toHaveLength(ALL_GAME_ROUNDS.length);

    const siteOfServiceCount = ALL_GAME_ROUNDS.filter(
      (r) => r.anomalyTag === 'Site of Service',
    ).length;
    expect(siteOfServiceCount).toBeGreaterThanOrEqual(40);

    const ids = new Set(ALL_CASES.map((c) => c.id));
    const slugs = new Set(ALL_CASES.map((c) => c.slug));
    expect(ids.size).toBe(ALL_CASES.length);
    expect(slugs.size).toBe(ALL_CASES.length);
  });

  it('has complete, auditable source citations and positive price points for every case', () => {
    for (const item of ALL_CASES) {
      expect(item.hospital.trim().length).toBeGreaterThan(0);
      expect(item.procedure.trim().length).toBeGreaterThan(0);
      expect(item.billingCode.trim().length).toBeGreaterThan(0);
      expect(item.neutralCategory.trim().length).toBeGreaterThan(0);
      expect(item.source.publication.trim().length).toBeGreaterThan(0);
      expect(item.source.title.trim().length).toBeGreaterThan(0);
      expect(item.source.year.trim().length).toBeGreaterThan(0);
      expect(item.source.note.trim().length).toBeGreaterThan(0);
      expect(item.source.url).toMatch(/^https:\/\//);

      expect(item.prices.length).toBeGreaterThanOrEqual(2);
      for (const p of item.prices) {
        expect(p.label.trim().length).toBeGreaterThan(0);
        expect(p.amount).toBeGreaterThan(0);
      }
    }
  });

  it('keeps every game round slider range and target/anchor prices mathematically consistent', () => {
    for (const round of ALL_GAME_ROUNDS) {
      expect(round.revealTitle.trim().length).toBeGreaterThan(0);
      expect(round.promptTitle.trim().length).toBeGreaterThan(0);
      expect(round.promptQuestion.trim().length).toBeGreaterThan(0);
      expect(round.sliderStep).toBeGreaterThan(0);
      expect(round.sliderMin).toBeLessThan(round.sliderMax);
      expect(round.targetPrice).toBeGreaterThanOrEqual(round.sliderMin);
      expect(round.targetPrice).toBeLessThanOrEqual(round.sliderMax);
      expect(round.anchorPrice).toBeGreaterThanOrEqual(round.sliderMin);
      expect(round.anchorPrice).toBeLessThanOrEqual(round.sliderMax);
      expect(round.sliderInitial).toBeGreaterThanOrEqual(round.sliderMin);
      expect(round.sliderInitial).toBeLessThanOrEqual(round.sliderMax);

      const priceAmounts = round.prices.map((p) => p.amount);
      expect(priceAmounts).toContain(round.anchorPrice);
      expect(priceAmounts).toContain(round.targetPrice);
    }
  });

  it('enforces strict anti-spoiler rules across every round prompt and binary trap note', () => {
    const multiplierPattern = /(\d+(?:\.\d+)?\s*[×x]\b|×)/i;
    const forbiddenTerms = /\b(markup|beats\s+insurance|paradox)\b/i;

    for (const round of ALL_GAME_ROUNDS) {
      const targetFormatted = formatUSD(round.targetPrice);
      const targetDigitsPattern = new RegExp(`\\b${round.targetPrice}\\b`);
      const textsToCheck = [
        round.promptTitle,
        round.promptQuestion,
        ...(round.binaryTrap ? [round.binaryTrap.question, round.binaryTrap.revealNote] : []),
      ];

      for (const text of textsToCheck) {
        expect(text, `Spoiler formatted target price in ${round.id}`).not.toContain(targetFormatted);
        expect(text, `Spoiler raw target digits in ${round.id}`).not.toMatch(targetDigitsPattern);
        expect(text, `Spoiler multiplier in ${round.id}`).not.toMatch(multiplierPattern);
        expect(text, `Spoiler term in ${round.id}`).not.toMatch(forbiddenTerms);
      }
    }
  });

  it('includes valid Round 2 binary trap and Round 5 Madrid flight arbitrage math', () => {
    const round2 = GAME_ROUNDS[1];
    expect(round2.binaryTrap).toBeDefined();
    expect(round2.binaryTrap?.correctId).toBe('cash');
    expect([round2.binaryTrap?.optionA.id, round2.binaryTrap?.optionB.id]).toContain(
      round2.binaryTrap?.correctId,
    );

    const round5 = GAME_ROUNDS[4];
    expect(round5.flightBreakdown).toBeDefined();
    const fb = round5.flightBreakdown!;
    const tripTotal = fb.flightCost + fb.hotelCost + fb.abroadProcedureCost;
    expect(tripTotal).toBe(9987);
    expect(fb.usProcedureCost - tripTotal).toBe(18197);
  });

  it('anonymizes all 153 cases so no specific hospital, health-system, or doctor proper names appear', () => {
    const forbiddenInstitutionPatterns: RegExp[] = [
      /\bDr\.?\s+[A-Z]/,
      /\bM\.D\.\b/,
      /\bD\.O\.\b/,
      /\bNPI\b/,
      /\bAurora\b/i,
      /\bMass\s+General\b/i,
      /\bMassachusetts\s+General\b/i,
      /\bSutter\b/i,
      /\bCPMC\b/i,
      /\bCalifornia\s+Pacific\b/i,
      /\bUniversity\s+of\s+/i,
      /\bUMMC\b/i,
      /\bPenn\s+Medicine\b/i,
      /\bMemorial\s+Regional\b/i,
      /\bHCA\b/i,
      /\bMoffitt\b/i,
      /\bCedars\b/i,
      /\bMayo\b/i,
      /\bCleveland\s+Clinic\b/i,
      /\bMount\s+Sinai\b/i,
      /\bNYU\b/i,
      /\bKaiser\b/i,
      /\bStanford\b/i,
      /\bJohns\s+Hopkins\b/i,
      /\bBaptist\b/i,
      /\bAdventHealth\b/i,
      /\bProvidence\b/i,
      /\bAscension\b/i,
      /\bBaylor\b/i,
      /\bMethodist\b/i,
      /\bMercy\b/i,
      /\bBanner\b/i,
      /\bAtrium\b/i,
      /\bIntermountain\b/i,
      /\bNorthwell\b/i,
      /\bOchsner\b/i,
      /\bPresbyterian\b/i,
      /\bMontefiore\b/i,
      /\bUCSF\b/i,
      /\bUCLA\b/i,
      /\bSt\.?\s+Luke/i,
      /\bSt\.?\s+Jude/i,
      /\bSacred\s+Heart\b/i,
      /\bSamaritan\b/i,
      /\bGrady\b/i,
      /\bParkland\b/i,
      /\bTemple\s+(?:University|Health|Hospital)\b/i,
      /\bBrigham\b/i,
      /\bMedical\s+City\b/i,
      /\bWellStar\b/i,
      /\bPiedmont\b/i,
      /\bCorewell\b/i,
      /\bNovant\b/i,
      /\bGeisinger\b/i,
      /\bSpectrum\s+Health\b/i,
      /\bSentara\b/i,
      /\bChristianaCare\b/i,
      /\bBeaumont\b/i,
      /\bHenry\s+Ford\b/i,
      /\bSharp\s+(?:Memorial|Grossmont|Chula|Health)\b/i,
      /\bScripps\b/i,
      /\bHonorHealth\b/i,
      /\bDignity\s+Health\b/i,
      /\bCommonSpirit\b/i,
      /\bTenet\b/i,
      /\bPrime\s+Healthcare\b/i,
      /\bTrinity\s+Health\b/i,
    ];

    for (const round of ALL_GAME_ROUNDS) {
      const fieldsToAudit: Array<[string, string]> = [
        ['hospital', round.hospital],
        ['promptTitle', round.promptTitle],
        ['promptQuestion', round.promptQuestion],
        ['revealTitle', round.revealTitle],
        ['summary', round.summary],
        ['punchline', round.punchline],
        ['source.note', round.source.note],
        ...round.prices.flatMap((p, idx): Array<[string, string]> => [
          [`prices[${idx}].label`, p.label],
          ...(p.sublabel ? [[`prices[${idx}].sublabel`, p.sublabel] as [string, string]] : []),
        ]),
        ...(round.binaryTrap
          ? ([
              ['binaryTrap.question', round.binaryTrap.question],
              ['binaryTrap.revealNote', round.binaryTrap.revealNote],
            ] as Array<[string, string]>)
          : []),
      ];

      for (const [field, value] of fieldsToAudit) {
        for (const pattern of forbiddenInstitutionPatterns) {
          expect(
            value,
            `Found un-anonymized institution name matching ${pattern} in ${round.id}.${field}: "${value}"`,
          ).not.toMatch(pattern);
        }
      }
    }
  });

  it('uses only real negotiated, cash, or Medicare paid rates (zero chargemaster or billed charges)', () => {
    const forbiddenChargemasterPattern =
      /chargemaster|billed charge|submitted charge|gross charge|sticker price|list price|uninsured list/i;

    for (const round of ALL_GAME_ROUNDS) {
      for (const p of round.prices) {
        expect(
          p.role,
          `Found disallowed 'sticker' role in ${round.id} (${p.label})`,
        ).not.toBe('sticker');
      }

      const fieldsToAudit: Array<[string, string]> = [
        ['anchorLabel', round.anchorLabel],
        ['targetLabel', round.targetLabel],
        ['promptTitle', round.promptTitle],
        ['promptQuestion', round.promptQuestion],
        ['revealTitle', round.revealTitle],
        ['summary', round.summary],
        ['punchline', round.punchline],
        ...round.prices.flatMap((p, idx): Array<[string, string]> => [
          [`prices[${idx}].label`, p.label],
          ...(p.sublabel ? [[`prices[${idx}].sublabel`, p.sublabel] as [string, string]] : []),
        ]),
      ];

      for (const [field, value] of fieldsToAudit) {
        expect(
          value,
          `Found chargemaster/billed-charge wording in ${round.id}.${field}: "${value}"`,
        ).not.toMatch(forbiddenChargemasterPattern);
      }
    }
  });
});
