'use client';

import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PlatformBadge } from './PlatformLogo';
import { formatVolume, formatDate } from '@/utils/format';
import type { Market } from '@/hooks/useMarkets';

interface MarketCardProps {
  market: Market;
}

export function MarketCard({ market }: MarketCardProps) {
  return (
    <Link href={`/markets/${market.id}`} className="block">
      {/* Card with min-height for touch target (44px minimum) */}
      <Card className="border border-border hover:border-primary/50 active:border-primary/70 transition-colors min-h-[100px]">
        <CardContent className="p-4 md:p-5">
          {/* Header with title and platform badge */}
          <div className="flex items-start justify-between gap-3 mb-3 md:mb-4">
            {/* Responsive typography: larger on mobile for readability */}
            <h3 className="font-medium text-foreground line-clamp-2 flex-1 text-base md:text-sm leading-snug">
              {market.name}
            </h3>
            <PlatformBadge platform={market.platform} />
          </div>

          {/* Stats row with responsive spacing */}
          <div className="flex items-center justify-between text-sm md:text-xs">
            <div className="flex items-center gap-3 md:gap-4">
              <div>
                <span className="text-muted-foreground">Vol: </span>
                <span className="font-medium text-foreground">
                  {formatVolume(market.totalVolume)}
                </span>
              </div>
              {market.event?.endDate && (
                <div>
                  <span className="text-muted-foreground">Ends: </span>
                  <span className="font-medium text-foreground">
                    {formatDate(market.event.endDate, 'short')}
                  </span>
                </div>
              )}
            </div>

            {market.event?.category && (
              <Badge
                variant="outline"
                className="text-xs shrink-0 h-6 md:h-5 px-2"
              >
                {market.event.category}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
