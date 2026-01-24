import { distance } from 'fastest-levenshtein';

/**
 * Normalize string for comparison: lowercase, trim, collapse whitespace, remove punctuation
 */
export function normalizeString(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s]/g, ' ') // Replace punctuation with spaces
    .replace(/\s+/g, ' ') // Collapse multiple spaces
    .trim();
}

/**
 * Calculate Levenshtein-based similarity (0-1)
 * 1 = identical, 0 = completely different
 */
export function calculateStringSimilarity(str1: string, str2: string): number {
  const s1 = normalizeString(str1);
  const s2 = normalizeString(str2);

  if (s1 === s2) return 1;
  if (s1.length === 0 || s2.length === 0) return 0;

  const maxLen = Math.max(s1.length, s2.length);
  const dist = distance(s1, s2);

  return 1 - dist / maxLen;
}

/**
 * Calculate Jaccard (token/word) similarity (0-1)
 * Handles word reordering: "Trump wins 2024" vs "2024 Trump victory"
 */
export function calculateTokenSimilarity(str1: string, str2: string): number {
  const s1 = normalizeString(str1);
  const s2 = normalizeString(str2);

  if (s1 === s2) return 1;
  if (s1.length === 0 || s2.length === 0) return 0;

  const tokens1 = new Set(s1.split(' ').filter((t) => t.length > 0));
  const tokens2 = new Set(s2.split(' ').filter((t) => t.length > 0));

  if (tokens1.size === 0 || tokens2.size === 0) return 0;

  // Calculate intersection
  let intersection = 0;
  for (const token of tokens1) {
    if (tokens2.has(token)) {
      intersection++;
    }
  }

  // Calculate union
  const union = tokens1.size + tokens2.size - intersection;

  return union > 0 ? intersection / union : 0;
}

/**
 * Combined similarity: 0.6 × Levenshtein + 0.4 × Jaccard
 * Balances character-level and word-level matching
 */
export function calculateCombinedSimilarity(str1: string, str2: string): number {
  const levenshtein = calculateStringSimilarity(str1, str2);
  const jaccard = calculateTokenSimilarity(str1, str2);

  return 0.6 * levenshtein + 0.4 * jaccard;
}

/**
 * Calculate similarity for array of strings (outcomes/contracts)
 * Returns best match Jaccard similarity across all outcome pairs
 */
export function calculateOutcomesSimilarity(
  outcomes1: string[],
  outcomes2: string[]
): number {
  if (outcomes1.length === 0 || outcomes2.length === 0) return 0;

  // Normalize all outcomes
  const normalized1 = new Set(outcomes1.map(normalizeString).filter((s) => s.length > 0));
  const normalized2 = new Set(outcomes2.map(normalizeString).filter((s) => s.length > 0));

  if (normalized1.size === 0 || normalized2.size === 0) return 0;

  // Calculate Jaccard similarity on outcomes
  let intersection = 0;
  for (const outcome of normalized1) {
    if (normalized2.has(outcome)) {
      intersection++;
    }
  }

  const union = normalized1.size + normalized2.size - intersection;

  return union > 0 ? intersection / union : 0;
}

/**
 * Calculate date proximity score (0-1)
 * 0 days apart = 1.0
 * 1-3 days = 0.9
 * 4-7 days = 0.7
 * 8-30 days = 0.5
 * 31+ days = 0.2
 */
export function calculateDateProximity(
  date1: Date | null,
  date2: Date | null
): number {
  // If either date is null, return neutral score
  if (!date1 || !date2) return 0.5;

  const diffMs = Math.abs(date1.getTime() - date2.getTime());
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  if (diffDays === 0) return 1.0;
  if (diffDays <= 3) return 0.9;
  if (diffDays <= 7) return 0.7;
  if (diffDays <= 30) return 0.5;
  return 0.2;
}
