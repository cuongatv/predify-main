/**
 * Re-export integration types from shared package
 * This allows local imports while maintaining a single source of truth
 */
export type {
  // Event hierarchy types
  TransformedEvent,
  TransformedMarket,
  TransformedPriceHistory,
  // Series types (Kalshi-only)
  TransformedSeries,
  // Sync types
  SyncResult,
  SyncStatus,
  PlatformSyncStatus,
  // Legacy types (DEPRECATED - for backward compatibility only)
  TransformedContract,
  LegacyTransformedMarket,
  LegacyTransformedContract,
} from '@predify/types';
