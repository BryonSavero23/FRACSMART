import type { MisconceptionType } from './misconceptionTypes';
export type { MisconceptionType } from './misconceptionTypes';

// ── Types ──────────────────────────────────────────────────────────────────────

export type MisconceptionLabel =
  | 'adding_fractions'
  | 'denominator_only'
  | 'numerator_only'
  | 'whole_number_bias'
  | 'mixed_number_error'
  | 'unsimplified'
  | 'other';

export interface Fraction {
  numerator: number;
  denominator: number;
}

export interface DisplayNumber {
  whole: number;
  numerator: number;
  denominator: number;
}

export interface Question {
  fraction1: Fraction;
  fraction2: Fraction;
  correctAnswer: Fraction;
  display1?: DisplayNumber;
  display2?: DisplayNumber;
}

export interface PatternSet {
  correct: Fraction;
  adding_fractions: Fraction[];
  denominator_only: Fraction[];
  numerator_only: Fraction[];
  whole_number_bias: Fraction[];
  mixed_number_error: Fraction[];
}

export interface MisconceptionResult {
  type: MisconceptionType;
  message: string;
  tip: string;
}

// ── Core math helpers ──────────────────────────────────────────────────────────

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

export function simplify(fraction: Fraction): Fraction {
  const d = gcd(fraction.numerator, fraction.denominator);
  return { numerator: fraction.numerator / d, denominator: fraction.denominator / d };
}

/** True when both fractions reduce to the same lowest-terms form. */
export function isEqual(f1: Fraction, f2: Fraction): boolean {
  const s1 = simplify(f1);
  const s2 = simplify(f2);
  return s1.numerator === s2.numerator && s1.denominator === s2.denominator;
}

/** True when f1/f2 are mathematically equivalent (cross-multiplication). */
export function isEquivalent(f1: Fraction, f2: Fraction): boolean {
  return f1.numerator * f2.denominator === f2.numerator * f1.denominator;
}

// ── Pattern generation ─────────────────────────────────────────────────────────

/**
 * Dynamically generates misconception answer patterns from the fractions in
 * the question.  No answers are hardcoded – every pattern is derived from
 * fraction1, fraction2 (and optionally display1/display2 for mixed numbers).
 */
export function generatePatterns(question: Question): PatternSet {
  const { fraction1: f1, fraction2: f2, display1, display2 } = question;

  const correct: Fraction = {
    numerator: f1.numerator * f2.numerator,
    denominator: f1.denominator * f2.denominator,
  };

  // ── adding_fractions ────────────────────────────────────────────────────────
  // Naive: (n1+n2)/(d1+d2)
  // Proper common-denominator sum: (n1·d2 + n2·d1) / (d1·d2)
  const addingPatterns: Fraction[] = [
    { numerator: f1.numerator + f2.numerator, denominator: f1.denominator + f2.denominator },
    {
      numerator: f1.numerator * f2.denominator + f2.numerator * f1.denominator,
      denominator: f1.denominator * f2.denominator,
    },
  ];

  // ── denominator_only ────────────────────────────────────────────────────────
  // Student multiplied denominators correctly but did NOT multiply numerators –
  // instead used just one numerator as-is.
  const denomProd = f1.denominator * f2.denominator;
  const denomOnlyPatterns: Fraction[] = [
    { numerator: f1.numerator, denominator: denomProd },
    { numerator: f2.numerator, denominator: denomProd },
  ];

  // ── numerator_only ──────────────────────────────────────────────────────────
  // Student multiplied numerators correctly but kept only one denominator.
  const numProd = f1.numerator * f2.numerator;
  const numOnlyPatterns: Fraction[] = [
    { numerator: numProd, denominator: f1.denominator },
    { numerator: numProd, denominator: f2.denominator },
  ];

  // ── whole_number_bias ───────────────────────────────────────────────────────
  // Student ignores denominators; treats the "big numbers" as whole numbers.
  const wholePatterns: Fraction[] = [];
  // For pure fractions: student just multiplies numerators, drops denominators.
  wholePatterns.push({ numerator: numProd, denominator: 1 });
  // For mixed-number display: student multiplies only the whole parts.
  if (display1 && display2 && (display1.whole > 0 || display2.whole > 0)) {
    const w1 = display1.whole > 0 ? display1.whole : f1.numerator;
    const w2 = display2.whole > 0 ? display2.whole : f2.numerator;
    const wholeProd = w1 * w2;
    if (wholeProd !== numProd) {
      wholePatterns.push({ numerator: wholeProd, denominator: 1 });
    }
  }

  // ── mixed_number_error ──────────────────────────────────────────────────────
  // Student fails to convert mixed numbers to improper fractions correctly.
  const mixedPatterns: Fraction[] = [];
  if (display1 && display2) {
    const d1Mixed = display1.whole > 0 && display1.numerator > 0;
    const d2Mixed = display2.whole > 0 && display2.numerator > 0;

    if (d1Mixed || d2Mixed) {
      // Pattern A – use the whole part as numerator (e.g. 4 3/7 → 4/7)
      const wrongA1: Fraction = d1Mixed
        ? { numerator: display1.whole, denominator: display1.denominator }
        : f1;
      const wrongA2: Fraction = d2Mixed
        ? { numerator: display2.whole, denominator: display2.denominator }
        : f2;

      if (d1Mixed && d2Mixed) {
        mixedPatterns.push({
          numerator: wrongA1.numerator * wrongA2.numerator,
          denominator: wrongA1.denominator * wrongA2.denominator,
        });
      }
      if (d1Mixed) {
        mixedPatterns.push({
          numerator: wrongA1.numerator * f2.numerator,
          denominator: wrongA1.denominator * f2.denominator,
        });
      }
      if (d2Mixed) {
        mixedPatterns.push({
          numerator: f1.numerator * wrongA2.numerator,
          denominator: f1.denominator * wrongA2.denominator,
        });
      }

      // Pattern B – use only the fractional part (e.g. 4 3/7 → 3/7)
      const wrongB1: Fraction = d1Mixed
        ? { numerator: display1.numerator, denominator: display1.denominator }
        : f1;
      const wrongB2: Fraction = d2Mixed
        ? { numerator: display2.numerator, denominator: display2.denominator }
        : f2;

      if (d1Mixed && d2Mixed) {
        mixedPatterns.push({
          numerator: wrongB1.numerator * wrongB2.numerator,
          denominator: wrongB1.denominator * wrongB2.denominator,
        });
      }
      if (d1Mixed) {
        mixedPatterns.push({
          numerator: wrongB1.numerator * f2.numerator,
          denominator: wrongB1.denominator * f2.denominator,
        });
      }
      if (d2Mixed) {
        mixedPatterns.push({
          numerator: f1.numerator * wrongB2.numerator,
          denominator: f1.denominator * wrongB2.denominator,
        });
      }

      // Pattern C – wrong formula: whole × denominator only (omits + numerator)
      // e.g. 4 3/7 → (4×7)/7 = 28/7 instead of (4×7+3)/7 = 31/7
      const wrongC1: Fraction = d1Mixed
        ? { numerator: display1.whole * display1.denominator, denominator: display1.denominator }
        : f1;
      const wrongC2: Fraction = d2Mixed
        ? { numerator: display2.whole * display2.denominator, denominator: display2.denominator }
        : f2;

      if (d1Mixed) {
        mixedPatterns.push({
          numerator: wrongC1.numerator * f2.numerator,
          denominator: wrongC1.denominator * f2.denominator,
        });
      }
      if (d2Mixed) {
        mixedPatterns.push({
          numerator: f1.numerator * wrongC2.numerator,
          denominator: f1.denominator * wrongC2.denominator,
        });
      }
    }
  }

  // When a mixed_number_error pattern coincides with a denominator_only or
  // numerator_only pattern (e.g. 5/6 × 1⅓ → 5/18 appears in both), keep it in
  // the mixed bucket.  PRIORITY_ORDER places mixed_number_error above
  // denominator_only / numerator_only, so the more-specific label wins
  // automatically during detection without any pre-filtering here.
  return {
    correct,
    adding_fractions: addingPatterns,
    denominator_only: denomOnlyPatterns,
    numerator_only: numOnlyPatterns,
    whole_number_bias: wholePatterns,
    mixed_number_error: mixedPatterns,
  };
}

// ── Priority-based detection ───────────────────────────────────────────────────

/**
 * Descending specificity order.  When multiple patterns match the same answer,
 * only the highest-priority label is returned so that a more-specific error is
 * never masked by a more-generic one (e.g. mixed_number_error beats
 * denominator_only when both fire on the same value).
 */
const PRIORITY_ORDER: MisconceptionLabel[] = [
  'mixed_number_error',
  'whole_number_bias',
  'denominator_only',
  'numerator_only',
  'adding_fractions',
  'unsimplified',
  // 'other' is the implicit fallback — not listed here
];

/**
 * Detects the single highest-priority misconception in the student's answer.
 *
 * Rules applied:
 * • Returns []          – answer is correct and fully simplified.
 * • Returns ['other']   – wrong but no specific pattern matched.
 * • Returns [label]     – the highest-priority matching misconception.
 *
 * Constraints:
 * • `numerator_only` is skipped when either operand has a whole-number part
 *   (mixed number or integer), because the error is not meaningful there.
 * • When a generated pattern is mathematically equal to the correct answer,
 *   matching requires an exact numerator/denominator pair to prevent false
 *   positives from other unsimplified-but-correct forms.
 */
export function detectMisconceptions(
  studentAnswer: Fraction,
  question: Question,
): MisconceptionLabel[] {
  if (!studentAnswer || !studentAnswer.denominator) return ['other'];

  const { correctAnswer, display1, display2 } = question;
  const equivalent = isEquivalent(studentAnswer, correctAnswer);
  const studentIsUnsimplified = gcd(studentAnswer.numerator, studentAnswer.denominator) > 1;

  // Correct and fully simplified — no misconception
  if (equivalent && !studentIsUnsimplified) return [];

  const patterns = generatePatterns(question);

  // numerator_only only fires when both operands are pure fractions (whole = 0)
  const hasMixedOrWholeOperand =
    (display1 !== undefined && display1.whole > 0) ||
    (display2 !== undefined && display2.whole > 0);
  const numOnlyPatterns: Fraction[] = hasMixedOrWholeOperand ? [] : patterns.numerator_only;

  const matched = new Set<MisconceptionLabel>();

  // Standard match: exact when pattern ≡ correct answer (prevents other unsimplified
  // correct forms from firing), fuzzy otherwise.
  const tryMatch = (patternList: Fraction[], label: MisconceptionLabel): void => {
    for (const p of patternList) {
      const patternIsCorrect = isEquivalent(p, correctAnswer);
      const hit = patternIsCorrect
        ? studentAnswer.numerator === p.numerator && studentAnswer.denominator === p.denominator
        : isEquivalent(studentAnswer, p);
      if (hit) {
        matched.add(label);
        return;
      }
    }
  };

  // mixed_number_error always requires an exact (n, d) match so that a
  // denominator_only or numerator_only answer that happens to be equivalent
  // to a wrong-conversion pattern is not mis-labelled as mixed_number_error.
  const tryMatchExact = (patternList: Fraction[], label: MisconceptionLabel): void => {
    for (const p of patternList) {
      if (studentAnswer.numerator === p.numerator && studentAnswer.denominator === p.denominator) {
        matched.add(label);
        return;
      }
    }
  };

  tryMatchExact(patterns.mixed_number_error, 'mixed_number_error');
  tryMatch(patterns.whole_number_bias, 'whole_number_bias');
  tryMatch(patterns.denominator_only, 'denominator_only');
  tryMatch(numOnlyPatterns, 'numerator_only');
  tryMatch(patterns.adding_fractions, 'adding_fractions');

  if (equivalent && studentIsUnsimplified) matched.add('unsimplified');

  // numerator_only is already the more-specific diagnosis: the student got the
  // numerator right but used the wrong denominator.  Reporting "also unsimplified"
  // on top would be misleading because the answer is only equivalent-but-not-
  // simplified as a side-effect of the numerator_only error, not as a separate
  // simplification failure.
  if (matched.has('numerator_only')) matched.delete('unsimplified');

  // Return all matched labels in descending priority order.
  // This supports multi-label results (e.g. denominator_only + unsimplified).
  const result: MisconceptionLabel[] = PRIORITY_ORDER.filter(l => matched.has(l));
  if (result.length > 0) return result;

  // 'other' is only for incorrect answers that matched no pattern.
  // Correct answers are always [] — guard against any logic drift above.
  if (equivalent) return [];
  return ['other'];
}

// ── Backward-compatible single-label API (used by PracticeMode) ────────────────

const MISCONCEPTION_MESSAGES: Record<MisconceptionLabel, { message: string; tip: string }> = {
  adding_fractions: {
    message: 'You added the numbers instead of multiplying them.',
    tip: 'Multiply the top numbers and the bottom numbers, not add.',
  },
  denominator_only: {
    message: 'You multiplied the bottom numbers but added the top numbers.',
    tip: 'Multiply both the top and bottom numbers.',
  },
  numerator_only: {
    message: 'You multiplied the top numbers but added the bottom numbers.',
    tip: 'Multiply both the top and bottom numbers.',
  },
  whole_number_bias: {
    message: 'Multiplying fractions can make the answer smaller.',
    tip: 'You are finding a part of a part, so the result is usually smaller.',
  },
  mixed_number_error: {
    message: 'You need to convert mixed numbers before multiplying.',
    tip: 'Change mixed numbers into improper fractions first.',
  },
  unsimplified: {
    message: 'Your answer is correct but needs to be simplified.',
    tip: 'Divide both numerator and denominator by their GCD.',
  },
  other: {
    message: 'Not quite! Remember: multiply top × top, then bottom × bottom.',
    tip: 'Multiply the top numbers together, then multiply the bottom numbers together.',
  },
};

export function detectMisconception(
  studentAnswer: Fraction | null,
  question: Question,
): MisconceptionResult {
  if (!studentAnswer || !studentAnswer.numerator || !studentAnswer.denominator) {
    return {
      type: 'other',
      message: "Let's try again! Remember to fill in both the top and bottom numbers.",
      tip: 'A fraction needs both a numerator (top) and denominator (bottom).',
    };
  }

  const types = detectMisconceptions(studentAnswer, question);

  if (types.length === 0) {
    return { type: null, message: "Excellent work! That's correct!", tip: '' };
  }

  // Pick the first non-'unsimplified' label as primary; fall back to first.
  const primary = (types.find(t => t !== 'unsimplified') ?? types[0]) as MisconceptionLabel;
  const msgs = MISCONCEPTION_MESSAGES[primary];
  return { type: primary as MisconceptionType, message: msgs.message, tip: msgs.tip };
}

// ── Question generator (used by PracticeMode) ──────────────────────────────────

export function generateQuestion(difficulty: 'beginner' | 'intermediate' | 'advanced'): Question {
  let numerator1: number, denominator1: number, numerator2: number, denominator2: number;

  switch (difficulty) {
    case 'beginner':
      numerator1 = Math.floor(Math.random() * 3) + 1;
      denominator1 = [2, 3, 4, 5][Math.floor(Math.random() * 4)];
      numerator2 = Math.floor(Math.random() * 3) + 1;
      denominator2 = [2, 3, 4, 5][Math.floor(Math.random() * 4)];
      break;
    case 'intermediate':
      numerator1 = Math.floor(Math.random() * 5) + 1;
      denominator1 = Math.floor(Math.random() * 6) + 2;
      numerator2 = Math.floor(Math.random() * 5) + 1;
      denominator2 = Math.floor(Math.random() * 6) + 2;
      break;
    default:
      numerator1 = Math.floor(Math.random() * 7) + 2;
      denominator1 = Math.floor(Math.random() * 8) + 3;
      numerator2 = Math.floor(Math.random() * 7) + 2;
      denominator2 = Math.floor(Math.random() * 8) + 3;
  }

  return {
    fraction1: { numerator: numerator1, denominator: denominator1 },
    fraction2: { numerator: numerator2, denominator: denominator2 },
    correctAnswer: simplify({ numerator: numerator1 * numerator2, denominator: denominator1 * denominator2 }),
  };
}

export function getWordProblem(question: Question, difficulty: string): string {
  const names = [
    'Amirah', 'Hafiz', 'Siti', 'Ahmad', 'Nurul', 'Farhan', 'Aisyah', 'Danial',
    'Zara', 'Irfan', 'Maya', 'Rizwan', 'Putri', 'Adam', 'Fatimah', 'Hassan',
  ];
  const items = [
    'a chocolate cake', 'a pizza', 'a bowl of noodles', 'a packet of nasi lemak',
    'a jar of cookies', 'a bottle of sirap bandung', 'a plate of roti canai',
    'a container of rendang', 'a box of kuih', 'a bag of muruku',
  ];
  const name = names[Math.floor(Math.random() * names.length)];
  const item = items[Math.floor(Math.random() * items.length)];
  const { fraction1, fraction2 } = question;

  if (difficulty === 'beginner') {
    return `${name} has ${item}. ${name} eats ${fraction1.numerator}/${fraction1.denominator} of it. Then ${name} shares ${fraction2.numerator}/${fraction2.denominator} of what's left with a friend. What fraction of the original amount did the friend receive?`;
  }
  if (difficulty === 'intermediate') {
    return `${name} baked ${item}. ${name}'s family ate ${fraction1.numerator}/${fraction1.denominator} of it. Then ${name} gave ${fraction2.numerator}/${fraction2.denominator} of the remaining portion to the neighbours. What fraction of the original ${item} did the neighbours get?`;
  }
  return `At the school canteen, ${name} bought ${item}. First, ${fraction1.numerator}/${fraction1.denominator} was set aside for the teachers. Then from what remained, ${fraction2.numerator}/${fraction2.denominator} was given to the younger students. What fraction represents the portion given to the younger students from the original ${item}?`;
}
