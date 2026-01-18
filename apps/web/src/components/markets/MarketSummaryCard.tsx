'use client';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { formatVolume } from '@/utils/format';
import type { Contract } from '@/hooks/useContracts';

interface Props {
  title: string;
  description: string;
  contracts: Contract[];
  dataKey: 'currentPrice' | 'volume' | 'liquidity';
  formatAsPercent?: boolean;
}

export function MarketSummaryCard({
  title,
  description,
  contracts,
  dataKey,
  formatAsPercent,
}: Props) {
  // Sort contracts by value descending
  const sortedContracts = [...contracts].sort((a, b) => {
    const aVal = parseFloat(a[dataKey] || '0');
    const bVal = parseFloat(b[dataKey] || '0');
    return bVal - aVal;
  });

  const maxValue = Math.max(
    ...sortedContracts.map((c) => parseFloat(c[dataKey] || '0'))
  );

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {sortedContracts.map((contract) => {
            const value = parseFloat(contract[dataKey] || '0');
            const percentage = maxValue > 0 ? (value / maxValue) * 100 : 0;
            const displayValue = formatAsPercent
              ? `${(value * 100).toFixed(0)}%`
              : formatVolume(value);

            return (
              <div key={contract.id} className="space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="truncate">{contract.name}</span>
                  <span className="font-medium ml-2">{displayValue}</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all"
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
