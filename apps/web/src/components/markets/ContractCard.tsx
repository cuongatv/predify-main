'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatVolume } from '@/utils/format';
import { CheckCircle2, XCircle } from 'lucide-react';
import type { Contract } from '@/hooks/useContracts';

interface Props {
  contract: Contract;
  showBidAsk?: boolean;
}

export function ContractCard({ contract, showBidAsk = false }: Props) {
  const price = parseFloat(contract.currentPrice || '0');
  const pricePercent = (price * 100).toFixed(0);
  const bidPrice = contract.bidPrice ? parseFloat(contract.bidPrice) : null;
  const askPrice = contract.askPrice ? parseFloat(contract.askPrice) : null;

  // Determine resolution status indicator
  const getResolutionIndicator = () => {
    if (contract.isWinner === true) {
      return (
        <Badge variant="default" className="bg-green-500/10 text-green-600 dark:text-green-400 border-0 gap-1">
          <CheckCircle2 className="w-3 h-3" />
          Winner
        </Badge>
      );
    }
    if (contract.isWinner === false) {
      return (
        <Badge variant="secondary" className="opacity-60 gap-1">
          <XCircle className="w-3 h-3" />
          Lost
        </Badge>
      );
    }
    return null;
  };

  return (
    <Card className={contract.isWinner === true ? 'ring-1 ring-green-500/30' : ''}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-base">{contract.name}</CardTitle>
          {getResolutionIndicator()}
        </div>
        {contract.outcome && (
          <p className="text-xs text-muted-foreground">
            Outcome: {contract.outcome}
          </p>
        )}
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

        {/* Bid/Ask spread for Kalshi contracts */}
        {showBidAsk && bidPrice !== null && askPrice !== null && (
          <div className="mt-3 pt-3 border-t flex justify-between text-sm">
            <div>
              <span className="text-green-600 dark:text-green-400 font-medium">
                {(bidPrice * 100).toFixed(0)}¢
              </span>
              <span className="text-xs text-muted-foreground ml-1">Bid</span>
            </div>
            <div className="text-xs text-muted-foreground">
              Spread: {((askPrice - bidPrice) * 100).toFixed(1)}¢
            </div>
            <div>
              <span className="text-xs text-muted-foreground mr-1">Ask</span>
              <span className="text-red-600 dark:text-red-400 font-medium">
                {(askPrice * 100).toFixed(0)}¢
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
