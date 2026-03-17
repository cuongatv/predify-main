'use client';

import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import type { OutcomeComparison } from '@/hooks/useEventGroups';

interface CrossPlatformDeltaProps {
  outcomeComparison: OutcomeComparison[];
  className?: string;
}

/**
 * Cross-platform price delta display.
 * For each outcome, shows: "Polymarket: 67% · Kalshi: 71% · Δ 4pp"
 * Highlights the spread with an amber badge when delta ≥ 3pp (arbitrage signal).
 *
 * Only renders outcomes that have prices on both platforms.
 */
export function CrossPlatformDelta({
  outcomeComparison,
  className,
}: CrossPlatformDeltaProps) {
  // Filter to outcomes that have prices on both platforms
  const comparableOutcomes = outcomeComparison.filter((comp) => {
    const pmPrice = comp.prices.find((p) => p.platform === 'polymarket')?.price;
    const kPrice = comp.prices.find((p) => p.platform === 'kalshi')?.price;
    return pmPrice !== null && pmPrice !== undefined && kPrice !== null && kPrice !== undefined;
  });

  if (comparableOutcomes.length === 0) return null;

  return (
    <div className={cn('space-y-2', className)}>
      {comparableOutcomes.map((comp) => {
        const pmData = comp.prices.find((p) => p.platform === 'polymarket')!;
        const kData = comp.prices.find((p) => p.platform === 'kalshi')!;

        const pmPct = Math.round((pmData.price ?? 0) * 100);
        const kPct = Math.round((kData.price ?? 0) * 100);
        const delta = Math.abs(pmPct - kPct);
        const isSignificant = delta >= 3;

        return (
          <div
            key={comp.outcome}
            className="flex items-center flex-wrap gap-x-2 gap-y-1 text-sm"
          >
            <span className="text-muted-foreground font-medium shrink-0">
              {comp.outcome}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-polymarket font-semibold">
                PM: {pmPct}%
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="text-kalshi font-semibold">K: {kPct}%</span>
              {delta > 0 && (
                <>
                  <span className="text-muted-foreground">·</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      'text-xs px-1.5 py-0 h-5',
                      isSignificant
                        ? 'bg-amber-500/10 text-amber-600 border-amber-500/30 dark:text-amber-400'
                        : 'text-muted-foreground',
                    )}
                  >
                    Δ {delta}pp
                  </Badge>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
