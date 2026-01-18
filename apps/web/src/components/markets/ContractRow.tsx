'use client';

import { Badge } from '@/components/ui/badge';
import { PriceSlider } from './PriceSlider';
import { formatVolume } from '@/utils/format';
import type { Contract } from '@/hooks/useContracts';

interface ContractRowProps {
  contract: Contract;
}

export function ContractRow({ contract }: ContractRowProps) {
  const price = parseFloat(contract.currentPrice) || 0;

  return (
    <div className="flex items-center gap-2 lg:gap-4 px-4 py-2 hover:bg-muted/30 min-w-fit">
      {/* Indentation + Contract name with badge */}
      <div className="flex-1 min-w-[180px] pl-8 flex items-center gap-2">
        <span className="text-sm">{contract.name}</span>
        <Badge variant="secondary" className="text-xs">
          Active
        </Badge>
      </div>

      {/* Price Slider */}
      <div className="w-[200px]">
        <PriceSlider price={price} />
      </div>

      {/* Platform - inherited from parent, spacer */}
      <div className="w-[100px] lg:w-[140px]" />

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
