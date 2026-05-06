export type ConfidenceLevel = 'high' | 'medium' | 'low';

/**
 * Maps each misconception label to its confidence level across a test session.
 *  3+ occurrences → 'high'
 *  2  occurrences → 'medium'
 *  1  occurrence  → 'low'
 */
export type MisconceptionProfile = Partial<Record<string, ConfidenceLevel>>;

/**
 * Counts how many times each misconception type appeared across all questions.
 *
 * Rules:
 * - 'other' is excluded – it provides no diagnostic signal.
 * - Correct answers contribute nothing (their type array is []).
 * - Each label is counted at most once per answer (deduplication guard against
 *   overlapping patterns ever producing duplicate labels for a single question).
 */
export function aggregateMisconceptions(
  allMisconceptionTypes: string[][],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const types of allMisconceptionTypes) {
    const seen = new Set<string>();
    for (const t of types) {
      if (t && t !== 'other' && !seen.has(t)) {
        seen.add(t);
        counts[t] = (counts[t] ?? 0) + 1;
      }
    }
  }
  return counts;
}

/**
 * Converts raw occurrence counts into a confidence-level profile.
 */
export function buildMisconceptionProfile(
  counts: Record<string, number>,
): MisconceptionProfile {
  const profile: MisconceptionProfile = {};
  for (const [type, count] of Object.entries(counts)) {
    if (count >= 3) profile[type] = 'high';
    else if (count === 2) profile[type] = 'medium';
    else profile[type] = 'low';
  }
  return profile;
}
