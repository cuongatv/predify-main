'use client';

import { EventGroupTable } from './EventGroupTable';
import { EventGroupCard } from './EventGroupCard';
import { Skeleton } from '@/components/ui/skeleton';
import type { EventGroupListItem } from '@/hooks/useEventGroups';

interface EventGroupListProps {
  eventGroups: EventGroupListItem[];
  isLoading?: boolean;
}

export function EventGroupList({
  eventGroups,
  isLoading = false,
}: EventGroupListProps) {
  if (isLoading) {
    return (
      <>
        {/* Desktop: Table skeleton */}
        <div className="hidden md:block">
          <EventGroupTable eventGroups={[]} isLoading />
        </div>

        {/* Mobile: Card skeletons */}
        <div className="md:hidden space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-border p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <Skeleton className="h-5 flex-1" />
                <Skeleton className="h-5 w-24" />
              </div>
              <div className="flex items-center gap-4">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-24" />
              </div>
            </div>
          ))}
        </div>
      </>
    );
  }

  if (eventGroups.length === 0) {
    return (
      <div className="rounded-lg border border-border p-8 text-center">
        <p className="text-muted-foreground">
          No markets found. Try adjusting your filters.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Desktop: Table view */}
      <div className="hidden md:block">
        <EventGroupTable eventGroups={eventGroups} />
      </div>

      {/* Mobile: Card view */}
      <div className="md:hidden space-y-3">
        {eventGroups.map((group) => (
          <EventGroupCard key={group.id} eventGroup={group} />
        ))}
      </div>
    </>
  );
}

// Legacy export for backward compatibility
/** @deprecated Use EventGroupList instead */
export const MarketGroupList = EventGroupList;
