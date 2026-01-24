'use client';

import { Badge } from '@/components/ui/badge';
import { PriceSlider } from './PriceSlider';
import { formatVolume } from '@/utils/format';
import { CheckCircle2 } from 'lucide-react';
import type { Contract } from '@/hooks/useContracts';

interface ContractRowProps {
  contract: Contract;
  showBidAsk?: boolean;
}

export function ContractRow({ contract, showBidAsk = false }: ContractRowProps) {
  const price = parseFloat(contract.currentPrice) || 0;
  const bidPrice = contract.bidPrice ? parseFloat(contract.bidPrice) : null;
  const askPrice = contract.askPrice ? parseFloat(contract.askPrice) : null;

  // Determine status badge
  const getStatusBadge = () => {
    if (contract.isWinner === true) {
      return (
        <Badge variant="default" className="text-xs bg-green-500/10 text-green-600 dark:text-green-400 border-0 gap-1">
          <CheckCircle2 className="w-3 h-3" />
          Winner
        </Badge>
      );
    }
    if (contract.isWinner === false) {
      return (
        <Badge variant="secondary" className="text-xs opacity-60">
          Resolved
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="text-xs">
        Active
      </Badge>
    );
  };

  return (
    <div className="flex items-center gap-2 lg:gap-4 px-4 py-2 hover:bg-muted/30 min-w-fit">
      {/* Indentation + Contract name with badge */}
      <div className="flex-1 min-w-[180px] pl-8 flex items-center gap-2">
        <span className="text-sm">{contract.name}</span>
        {getStatusBadge()}
      </div>

      {/* Price Slider */}
      <div className="w-[200px]">
        <PriceSlider price={price} />
      </div>

      {/* Bid/Ask for Kalshi (if enabled) */}
      {showBidAsk && (
        <div className="w-[100px] hidden lg:flex flex-col text-xs">
          {bidPrice !== null && askPrice !== null ? (
            <>
              <span className="text-green-600 dark:text-green-400">
                Bid: {(bidPrice * 100).toFixed(0)}¢
              </span>
              <span className="text-red-600 dark:text-red-400">
                Ask: {(askPrice * 100).toFixed(0)}¢
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      )}

      {/* Platform - inherited from parent, spacer */}
      <div className={showBidAsk ? 'w-[60px] lg:w-[80px]' : 'w-[100px] lg:w-[140px]'} />

      {/* Volume */}
      <div className="w-[100px] lg:w-[110px]">
        <span className="text-sm">{formatVolume(contract.volume)}</span>
      </div>

      {/* Open Interest */}
      <div className="w-[110px] hidden xl:flex">
        <span className="text-sm">{formatVolume(contract.liquidity)}</span>
      </div>

      {/* End date spacer */}
      <div className="w-[90px] lg:w-[100px]" />

      {/* Tags spacer */}
      <div className="w-[100px] lg:w-[120px]" />

      {/* Description spacer - hidden on smaller screens */}
      <div className="w-[180px] 2xl:w-[250px] hidden 2xl:flex" />
    </div>
  );
}
