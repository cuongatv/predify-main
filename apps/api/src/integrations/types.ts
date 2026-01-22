/**
 * Re-export integration types from shared package
 * This allows local imports while maintaining a single source of truth
 */
export type {
  // Event hierarchy types
  TransformedEvent,
  TransformedMarket,
  TransformedContract,
  TransformedPriceHistory,
  // Series types (Kalshi-only)
  TransformedSeries,
  // Sync types
  SyncResult,
  SyncStatus,
  PlatformSyncStatus,
  // Legacy types (for backward compatibility)
  LegacyTransformedMarket,
  LegacyTransformedContract,
} from '@predify/types';
