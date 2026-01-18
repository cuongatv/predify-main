'use client';

import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVolume } from '@/utils/format';

interface PlatformData {
  polymarket: number;
  kalshi: number;
}

interface StatsCardProps {
  title: string;
  value: number;
  platformData: PlatformData;
  isLoading?: boolean;
  formatAs?: 'currency' | 'number';
}

export function StatsCard({
  title,
  value,
  platformData,
  isLoading = false,
  formatAs = 'currency',
}: StatsCardProps) {
  if (isLoading) {
    return (
      <Card className="border border-border">
        <CardContent className="p-4">
          <Skeleton className="h-4 w-24 mb-2" />
          <Skeleton className="h-7 w-32 mb-4" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const formattedValue =
    formatAs === 'currency'
      ? formatVolume(value)
      : value.toLocaleString('en-US');

  const total = platformData.polymarket + platformData.kalshi;
  const polymarketPercent = total > 0 ? (platformData.polymarket / total) * 100 : 50;
  const kalshiPercent = total > 0 ? (platformData.kalshi / total) * 100 : 50;

  return (
    <Card className="border border-border bg-card shadow-sm">
      <CardContent className="p-4 lg:p-5">
        <p className="text-sm text-muted-foreground mb-1">{title}</p>
        <p className="text-2xl lg:text-3xl font-bold text-card-foreground mb-4 lg:mb-6">
          {formattedValue}
        </p>

        {/* Platform breakdown */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 lg:gap-3">
            <div className="flex items-center gap-1.5 w-20 lg:w-24 text-xs">
              <div className="w-2 h-2 rounded-full bg-primary" />
              <span className="text-muted-foreground">Polymarket</span>
            </div>
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all"
                style={{ width: `${polymarketPercent}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground w-16 lg:w-20 text-right">
              {formatAs === 'currency'
                ? formatVolume(platformData.polymarket)
                : platformData.polymarket.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-2 lg:gap-3">
            <div className="flex items-center gap-1.5 w-20 lg:w-24 text-xs">
              <div className="w-2 h-2 rounded-full bg-muted-foreground" />
              <span className="text-muted-foreground">Kalshi</span>
            </div>
            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-muted-foreground rounded-full transition-all"
                style={{ width: `${kalshiPercent}%` }}
              />
            </div>
            <span className="text-xs text-muted-foreground w-16 lg:w-20 text-right">
              {formatAs === 'currency'
                ? formatVolume(platformData.kalshi)
                : platformData.kalshi.toLocaleString()}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
