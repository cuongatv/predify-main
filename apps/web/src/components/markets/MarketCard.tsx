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
    <Link href={`/markets/${market.id}`}>
      <Card className="border border-border hover:border-primary/50 transition-colors">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3 mb-3">
            <h3 className="font-medium text-foreground line-clamp-2 flex-1">
              {market.name}
            </h3>
            <PlatformBadge platform={market.platform} />
          </div>

          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-4">
              <div>
                <span className="text-muted-foreground">Vol: </span>
                <span className="font-medium">
                  {formatVolume(market.totalVolume)}
                </span>
              </div>
              {market.endDate && (
                <div>
                  <span className="text-muted-foreground">Ends: </span>
                  <span className="font-medium">
                    {formatDate(market.endDate, 'short')}
                  </span>
                </div>
              )}
            </div>

            {market.category && (
              <Badge variant="outline" className="text-xs">
                {market.category}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
