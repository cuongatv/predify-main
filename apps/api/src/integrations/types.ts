/**
 * Re-export integration types from shared package
 * This allows local imports while maintaining a single source of truth
 */
export type {
  TransformedMarket,
  TransformedContract,
  TransformedPriceHistory,
  SyncResult,
  SyncStatus,
} from '@predify/types';
