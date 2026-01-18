'use client';

interface PriceSliderProps {
  price: number; // 0-1 value representing probability
}

export function PriceSlider({ price }: PriceSliderProps) {
  const displayPrice = `$${price.toFixed(2)}`;
  const percentage = price * 100;

  return (
    <div className="w-[176px]">
      <div className="flex items-center h-5">
        <span className="w-[65px] text-sm text-muted-foreground">No</span>
        <span className="px-1.5 py-0.5 bg-muted rounded text-sm font-medium">
          {displayPrice}
        </span>
        <span className="w-[65px] text-sm text-muted-foreground text-right">
          Yes
        </span>
      </div>
      <div className="h-2 bg-muted rounded-full mt-0.5">
        <div
          className="h-full bg-primary rounded-full transition-all"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
