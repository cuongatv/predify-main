import type { MatchingConfig, CategoryAliases } from './types';

/**
 * Default matching configuration
 * Weights sum to 1.0 for normalized scoring
 */
export const DEFAULT_MATCHING_CONFIG: MatchingConfig = {
  similarityThreshold: 0.85,
  weights: {
    name: 0.45, // Name similarity is most important
    category: 0.15, // Category match helps but isn't critical
    dateProximity: 0.2, // End date proximity matters
    outcomes: 0.2, // Contract outcomes should match
  },
};

/**
 * Category aliases for matching similar categories across platforms
 * Maps normalized category names to arrays of aliases
 */
export const CATEGORY_ALIASES: CategoryAliases = {
  politics: ['us politics', 'political', 'elections', 'us-elections'],
  crypto: ['cryptocurrency', 'bitcoin', 'ethereum', 'defi'],
  sports: ['sport', 'football', 'basketball', 'nfl', 'nba', 'mlb'],
  finance: ['economics', 'economy', 'markets', 'stocks', 'financial'],
  entertainment: ['pop culture', 'celebrity', 'movies', 'music'],
  science: ['tech', 'technology', 'space', 'climate'],
  world: ['global', 'international', 'geopolitics'],
};

/**
 * Get canonical category name from alias
 */
export function getCanonicalCategory(category: string | null): string | null {
  if (!category) return null;

  const normalized = category.toLowerCase().trim();

  // Check if it's already a canonical category
  if (CATEGORY_ALIASES[normalized]) {
    return normalized;
  }

  // Search for alias
  for (const [canonical, aliases] of Object.entries(CATEGORY_ALIASES)) {
    if (aliases.includes(normalized)) {
      return canonical;
    }
  }

  return normalized;
}
