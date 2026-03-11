'use client';

import Image from 'next/image';
import { cn } from '@/lib/utils';

interface PlatformLogoProps {
  platform: 'polymarket' | 'kalshi';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const iconMap = {
  polymarket: '/img/polymarket/favicon-32x32.png',
  kalshi: '/img/kalshi/favicon.ico',
};

const sizeMap = {
  sm: 14,
  md: 16,
  lg: 20,
};

export function PlatformLogo({
  platform,
  size = 'md',
  className,
}: PlatformLogoProps) {
  const px = sizeMap[size];
  return (
    <Image
      src={iconMap[platform]}
      alt={platform}
      width={px}
      height={px}
      className={cn('rounded-sm', className)}
    />
  );
}

// Icon-only badge for compact display in table cells
export function PlatformBadge({
  platform,
  className,
}: {
  platform: 'polymarket' | 'kalshi';
  className?: string;
}) {
  return (
    <span title={platform} className={cn('inline-flex items-center', className)}>
      <Image
        src={iconMap[platform]}
        alt={platform}
        width={16}
        height={16}
        className="rounded-sm"
      />
    </span>
  );
}
