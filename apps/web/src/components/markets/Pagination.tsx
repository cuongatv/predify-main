'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const pages = generatePageNumbers(currentPage, totalPages);

  return (
    <div className={cn('flex items-center justify-center gap-1.5 md:gap-1', className)}>
      {/* Previous button - touch-friendly size on mobile (44x44px min) */}
      <Button
        variant="outline"
        size="icon"
        className="h-11 w-11 md:h-9 md:w-9"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
      >
        <ChevronLeft className="h-5 w-5 md:h-4 md:w-4" />
      </Button>

      {pages.map((page, i) =>
        page === '...' ? (
          <span
            key={`ellipsis-${i}`}
            className="px-1.5 md:px-2 text-muted-foreground text-base md:text-sm"
          >
            ...
          </span>
        ) : (
          <Button
            key={page}
            variant={currentPage === page ? 'default' : 'outline'}
            size="icon"
            className="h-11 w-11 md:h-9 md:w-9 text-base md:text-sm font-medium"
            onClick={() => onPageChange(page as number)}
          >
            {page}
          </Button>
        )
      )}

      {/* Next button - touch-friendly size on mobile */}
      <Button
        variant="outline"
        size="icon"
        className="h-11 w-11 md:h-9 md:w-9"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
      >
        <ChevronRight className="h-5 w-5 md:h-4 md:w-4" />
      </Button>
    </div>
  );
}

function generatePageNumbers(
  current: number,
  total: number
): (number | '...')[] {
  // Show fewer pages on mobile to prevent overflow
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const pages: (number | '...')[] = [];

  // Always show first page
  pages.push(1);

  if (current > 3) {
    pages.push('...');
  }

  // Pages around current
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (current < total - 2) {
    pages.push('...');
  }

  // Always show last page
  if (total > 1) {
    pages.push(total);
  }

  return pages;
}

// Simple "Load More" alternative for infinite scroll
interface LoadMoreProps {
  onLoadMore: () => void;
  isLoading?: boolean;
  hasMore: boolean;
  className?: string;
}

export function LoadMore({
  onLoadMore,
  isLoading = false,
  hasMore,
  className,
}: LoadMoreProps) {
  if (!hasMore) return null;

  return (
    <div className={cn('flex justify-center', className)}>
      {/* Touch-friendly button with larger tap target on mobile */}
      <Button
        variant="outline"
        onClick={onLoadMore}
        disabled={isLoading}
        className="w-full max-w-xs h-12 md:h-10 text-base md:text-sm"
      >
        {isLoading ? 'Loading...' : 'Load More'}
      </Button>
    </div>
  );
}
