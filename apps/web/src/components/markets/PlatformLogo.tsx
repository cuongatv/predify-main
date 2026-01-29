'use client';

import { cn } from '@/lib/utils';

interface PlatformLogoProps {
  platform: 'polymarket' | 'kalshi';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeClasses = {
  sm: 'h-4 text-xs',
  md: 'h-5 text-sm',
  lg: 'h-6 text-base',
};

export function PlatformLogo({
  platform,
  size = 'md',
  className,
}: PlatformLogoProps) {
  if (platform === 'polymarket') {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-1 font-semibold text-primary-blue',
          sizeClasses[size],
          className
        )}
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className={cn(
            size === 'sm' ? 'w-4 h-4' : size === 'md' ? 'w-5 h-5' : 'w-6 h-6'
          )}
        >
          <circle cx="12" cy="12" r="10" />
        </svg>
        <span>Polymarket</span>
      </div>
    );
  }

  if (platform === 'kalshi') {
    return (
      <div
        className={cn(
          'inline-flex items-center gap-1 font-semibold text-foreground',
          sizeClasses[size],
          className
        )}
      >
        <span className="font-bold tracking-tight">Kalshi</span>
      </div>
    );
  }

  return null;
}

// Simple badge version for compact display
export function PlatformBadge({
  platform,
  className,
}: {
  platform: 'polymarket' | 'kalshi';
  className?: string;
}) {
  const colors = {
    polymarket: 'bg-primary-blue/10 text-primary-blue',
    kalshi: 'bg-kalshi/10 text-kalshi',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize',
        colors[platform],
        className
      )}
    >
      {platform}
    </span>
  );
}
