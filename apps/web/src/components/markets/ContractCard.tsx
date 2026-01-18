'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatVolume } from '@/utils/format';
import type { Contract } from '@/hooks/useContracts';

interface Props {
  contract: Contract;
}

export function ContractCard({ contract }: Props) {
  const price = parseFloat(contract.currentPrice || '0');
  const pricePercent = (price * 100).toFixed(0);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{contract.name}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between">
          <div>
            <p className="text-3xl font-bold text-primary">{pricePercent}%</p>
            <p className="text-xs text-muted-foreground">Current Price</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium">
              {formatVolume(contract.volume)}
            </p>
            <p className="text-xs text-muted-foreground">Volume</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
