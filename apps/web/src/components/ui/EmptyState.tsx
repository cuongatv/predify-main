'use client';

import { Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  /** Empty state title */
  title?: string;
  /** Empty state message */
  message?: string;
  /** Custom icon component */
  icon?: React.ReactNode;
  /** Action button text */
  actionText?: string;
  /** Callback when action button is clicked */
  onAction?: () => void;
  /** Custom className for container */
  className?: string;
}

export function EmptyState({
  title = 'No data found',
  message = 'There are no items to display at the moment.',
  icon,
  actionText,
  onAction,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center py-12 px-4 text-center ${className}`}
    >
      <div className="rounded-full bg-muted p-4 mb-4">
        {icon || <Inbox className="h-8 w-8 text-muted-foreground" />}
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground max-w-md mb-6">{message}</p>
      {actionText && onAction && (
        <Button onClick={onAction} variant="outline">
          {actionText}
        </Button>
      )}
    </div>
  );
}
