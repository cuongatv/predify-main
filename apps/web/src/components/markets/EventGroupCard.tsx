'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PlatformLogo } from './PlatformLogo';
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
      <Card className="border border-border hover:border-primary/50 active:border-primary/70 transition-colors min-h-[100px] overflow-hidden">
        <CardContent className="p-0">
          {/* Thumbnail with platform badge overlay */}
          <div className="relative w-full h-[80px] bg-muted/30">
            {eventGroup.icon ? (
              <Image
                src={eventGroup.icon}
                alt=""
                fill
                className="object-cover"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <span className="text-2xl text-muted-foreground/30">📊</span>
              </div>
            )}
            {/* Platform badge overlay — top-right corner */}
            <div className="absolute top-1.5 right-1.5 flex gap-0.5">
              {hasBothPlatforms ? (
                <>
                  <span className="bg-background/80 backdrop-blur-sm rounded p-0.5">
                    <PlatformLogo platform="polymarket" size="sm" />
                  </span>
                  <span className="bg-background/80 backdrop-blur-sm rounded p-0.5">
                    <PlatformLogo platform="kalshi" size="sm" />
                  </span>
                </>
              ) : (
                platforms.map((p) => (
                  <span key={p} className="bg-background/80 backdrop-blur-sm rounded p-0.5">
                    <PlatformLogo platform={p as 'polymarket' | 'kalshi'} size="sm" />
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Content below thumbnail */}
          <div className="p-4 md:p-5">
            {/* Title */}
            <h3 className="font-medium text-foreground line-clamp-2 flex-1 text-base md:text-sm leading-snug mb-3 md:mb-4">
              {eventGroup.name}
            </h3>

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
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

// Legacy export for backward compatibility
/** @deprecated Use EventGroupCard instead */
export const MarketGroupCard = EventGroupCard;
