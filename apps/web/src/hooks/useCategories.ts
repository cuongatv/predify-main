'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function useCategories() {
  return useQuery({
    queryKey: ['event-group-categories'],
    queryFn: () => api.get<string[]>('/event-groups/categories'),
    staleTime: 5 * 60 * 1000,
  });
}
