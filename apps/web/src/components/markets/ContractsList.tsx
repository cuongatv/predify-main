'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { ContractRow } from './ContractRow';
import { useContracts } from '@/hooks/useContracts';

interface ContractsListProps {
  marketId: string;
}

export function ContractsList({ marketId }: ContractsListProps) {
  const { data, isLoading } = useContracts(marketId);

  if (isLoading) {
    return (
      <div className="border-t border-border">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-2 pl-12">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-[176px]" />
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (!data?.contracts?.length) {
    return null;
  }

  const showBidAsk = data.platform === 'kalshi';

  return (
    <div className="border-t border-border bg-muted/20">
      {data.contracts.map((contract) => (
        <ContractRow key={contract.id} contract={contract} showBidAsk={showBidAsk} />
      ))}
    </div>
  );
}
