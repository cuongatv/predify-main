import type { TopOutcome } from '@/hooks/useEventGroups';

interface OutcomePricesProps {
  topOutcome: TopOutcome;
}

/**
 * Displays YES (green) and NO (red) prices with spread.
 * Used in expanded market rows within EventGroupTable.
 *
 *   YES $0.65  NO $0.35  Spread $0.30
 */
export function OutcomePrices({ topOutcome }: OutcomePricesProps) {
  const { yesPrice, noPrice } = topOutcome;
  const spread = Math.abs(yesPrice - noPrice);

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
        Yes {formatPrice(yesPrice)}
      </span>
      <span className="text-xs font-medium text-red-500 dark:text-red-400">
        No {formatPrice(noPrice)}
      </span>
      <span className="text-xs text-muted-foreground">
        Δ {formatPrice(spread)}
      </span>
    </div>
  );
}

function formatPrice(price: number): string {
  return `$${price.toFixed(2)}`;
}
