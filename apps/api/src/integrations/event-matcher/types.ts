/**
 * Event data structure for matching comparison
 */
export interface EventForMatching {
  id: string;
  platform: 'polymarket' | 'kalshi';
  name: string;
  description: string | null;
  category: string | null;
  endDate: Date | null;
  eventGroupId: string | null;
  outcomes: string[]; // Extracted from market-level outcome data
}

/**
 * Breakdown of similarity scores by factor
 */
export interface SimilarityBreakdown {
  name: number;
  category: number;
  dateProximity: number;
  outcomes: number;
}

/**
 * Full similarity result including overall score and breakdown
 */
export interface SimilarityResult {
  overall: number;
  breakdown: SimilarityBreakdown;
}

/**
 * Candidate match with event and similarity score
 */
export interface EventMatchCandidate {
  event: EventForMatching;
  similarity: SimilarityResult;
}

/**
 * Result of a matching operation
 */
export interface MatchResult {
  matched: boolean;
  eventGroupId: string | null;
  confidence: number;
  action: 'created_group' | 'added_to_group' | 'created_standalone' | 'no_match';
}

/**
 * Result of batch matching operation
 */
export interface BatchMatchResult {
  processed: number;
  matched: number;
  groupsCreated: number;
  eventsLinked: number;
}

/**
 * Configuration for similarity matching
 */
export interface MatchingConfig {
  // Threshold for automatic matching (0-1)
  similarityThreshold: number;

  // Weights for different similarity factors
  weights: {
    name: number;
    category: number;
    dateProximity: number;
    outcomes: number;
  };
}

/**
 * Category alias mapping for matching similar categories
 */
export type CategoryAliases = Record<string, string[]>;
