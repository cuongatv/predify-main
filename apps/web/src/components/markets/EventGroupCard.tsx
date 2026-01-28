'use client';

import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatVolume, formatDate } from '@/utils/format';
import type { EventGroupListItem } from '@/hooks/useEventGroups';

interface EventGroupCardProps {
  eventGroup: EventGroupListItem;
}

export function EventGroupCard({ eventGroup }: EventGroupCardProps) {
  const platforms = eventGroup.platforms.map((p) => p.platform);
  const hasBothPlatforms = platforms.includes('polymarket') && platforms.includes('kalshi');

  return (
    <Link href={`/markets/${eventGroup.id}`} className="block">
      <Card className="border border-border hover:border-primary/50 active:border-primary/70 transition-colors min-h-[100px]">
        <CardContent className="p-4 md:p-5">
          {/* Header with title and platform badges */}
          <div className="flex items-start justify-between gap-3 mb-3 md:mb-4">
            <h3 className="font-medium text-foreground line-clamp-2 flex-1 text-base md:text-sm leading-snug">
              {eventGroup.name}
            </h3>
            <div className="flex gap-1 shrink-0">
              {hasBothPlatforms ? (
                <Badge
                  variant="secondary"
                  className="bg-gradient-to-r from-violet-500/10 to-blue-500/10 text-violet-600 dark:text-violet-400 border-0 text-xs"
                >
                  Cross-Platform
                </Badge>
              ) : (
                eventGroup.platforms.map((p) => (
                  <Badge
                    key={p.platform}
                    variant="secondary"
                    className={
                      p.platform === 'polymarket'
                        ? 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-0 text-xs'
                        : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-0 text-xs'
                    }
                  >
                    {p.platform === 'polymarket' ? 'Polymarket' : 'Kalshi'}
                  </Badge>
                ))
              )}
            </div>
          </div>

          {/* Stats row */}
          <div className="flex items-center justify-between text-sm md:text-xs">
            <div className="flex items-center gap-3 md:gap-4">
              <div>
                <span className="text-muted-foreground">Vol: </span>
                <span className="font-medium text-foreground">
                  {formatVolume(eventGroup.totalVolume)}
                </span>
              </div>
              {eventGroup.endDate && (
                <div>
                  <span className="text-muted-foreground">Ends: </span>
                  <span className="font-medium text-foreground">
                    {formatDate(eventGroup.endDate, 'short')}
                  </span>
                </div>
              )}
              <div>
                <span className="text-muted-foreground">Markets: </span>
                <span className="font-medium text-foreground">
                  {eventGroup.marketCount}
                </span>
              </div>
            </div>

            {eventGroup.category && (
              <Badge
                variant="outline"
                className="text-xs shrink-0 h-6 md:h-5 px-2"
              >
                {eventGroup.category}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

// Legacy export for backward compatibility
/** @deprecated Use EventGroupCard instead */
export const MarketGroupCard = EventGroupCard;
