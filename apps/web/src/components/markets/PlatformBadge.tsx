'use client';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Platform = 'polymarket' | 'kalshi';

interface PlatformBadgeProps {
  platform: Platform;
  size?: 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

const platformConfig: Record<
  Platform,
  { label: string; bgColor: string; textColor: string }
> = {
  polymarket: {
    label: 'Polymarket',
    bgColor: 'bg-violet-500/10',
    textColor: 'text-violet-600 dark:text-violet-400',
  },
  kalshi: {
    label: 'Kalshi',
    bgColor: 'bg-blue-500/10',
    textColor: 'text-blue-600 dark:text-blue-400',
  },
};

export function PlatformBadge({
  platform,
  size = 'sm',
  showLabel = true,
  className,
}: PlatformBadgeProps) {
  const config = platformConfig[platform];

  return (
    <Badge
      variant="secondary"
      className={cn(
        config.bgColor,
        config.textColor,
        'border-0 font-medium',
        size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-1',
        className
      )}
    >
      {showLabel ? config.label : platform.charAt(0).toUpperCase()}
    </Badge>
  );
}

// Component for showing multiple platforms (for MarketGroups)
interface MultiplePlatformBadgesProps {
  platforms: Platform[];
  size?: 'sm' | 'md';
  className?: string;
}

export function MultiplePlatformBadges({
  platforms,
  size = 'sm',
  className,
}: MultiplePlatformBadgesProps) {
  const uniquePlatforms = [...new Set(platforms)];

  return (
    <div className={cn('flex gap-1', className)}>
      {uniquePlatforms.map((platform) => (
        <PlatformBadge key={platform} platform={platform} size={size} />
      ))}
    </div>
  );
}
