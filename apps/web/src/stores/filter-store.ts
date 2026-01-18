'use client';

import { create } from 'zustand';

export type Platform = 'all' | 'polymarket' | 'kalshi';
export type SortBy = 'volume' | 'createdAt' | 'endDate' | 'name';
export type SortOrder = 'asc' | 'desc';

interface FilterState {
  platform: Platform;
  category: string | null;
  sortBy: SortBy;
  sortOrder: SortOrder;
  setPlatform: (platform: Platform) => void;
  setCategory: (category: string | null) => void;
  setSortBy: (sortBy: SortBy) => void;
  setSortOrder: (sortOrder: SortOrder) => void;
  resetFilters: () => void;
}

const initialState = {
  platform: 'all' as Platform,
  category: null,
  sortBy: 'createdAt' as SortBy,
  sortOrder: 'desc' as SortOrder,
};

export const useFilterStore = create<FilterState>((set) => ({
  ...initialState,
  setPlatform: (platform) => set({ platform }),
  setCategory: (category) => set({ category }),
  setSortBy: (sortBy) => set({ sortBy }),
  setSortOrder: (sortOrder) => set({ sortOrder }),
  resetFilters: () => set(initialState),
}));
