'use client';

import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ErrorStateProps {
  /** Error title */
  title?: string;
  /** Error message to display */
  message?: string;
  /** Callback function when retry button is clicked */
  onRetry?: () => void;
  /** Custom retry button text */
  retryText?: string;
  /** Show retry button */
  showRetry?: boolean;
  /** Custom className for container */
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message = 'An error occurred while loading the data. Please try again.',
  onRetry,
  retryText = 'Try again',
  showRetry = true,
  className = '',
}: ErrorStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center py-12 px-4 text-center ${className}`}
    >
      <div className="rounded-full bg-error/10 p-4 mb-4">
        <AlertCircle className="h-8 w-8 text-error" />
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-md mb-6">{message}</p>
      {showRetry && onRetry && (
        <Button onClick={onRetry} variant="outline" className="gap-2">
          <RefreshCw className="h-4 w-4" />
          {retryText}
        </Button>
      )}
    </div>
  );
}
