import type { TopOutcome } from '@/hooks/useEventGroups';

interface OutcomeRatioBarProps {
  topOutcome: TopOutcome;
}

export function OutcomeRatioBar({ topOutcome }: OutcomeRatioBarProps) {
  const { yesPrice, noPrice } = topOutcome;
  const total = yesPrice + noPrice;
  const yesPercent = total > 0 ? (yesPrice / total) * 100 : 50;

  // Format price as dollar value (e.g., 0.55 -> $0.55)
  const formattedPrice = `$${yesPrice.toFixed(2)}`;

  return (
    <div className="flex flex-col gap-0.5 w-[176px]">
      {/* Labels row: No - Price Badge - Yes */}
      <div className="flex items-center justify-between gap-1.5">
        <span className="text-xs text-gray-600 flex-1 text-left">No</span>
        <span className="text-xs font-medium text-blue-700 bg-blue-100 rounded-full px-1.5 py-0.5 shrink-0">
          {formattedPrice}
        </span>
        <span className="text-xs text-gray-600 flex-1 text-right">Yes</span>
      </div>

      {/* Ratio bar */}
      <div className="w-full h-2 bg-gray-200 rounded-md overflow-hidden">
        <div
          className="h-full bg-blue-500 rounded-md transition-all"
          style={{ width: `${yesPercent}%` }}
        />
      </div>
    </div>
  );
}
