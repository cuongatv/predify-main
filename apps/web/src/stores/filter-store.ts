'use client';

import { create } from 'zustand';

export type Platform = 'all' | 'polymarket' | 'kalshi';
export type SortBy = 'volume' | 'createdAt' | 'endDate' | 'name' | 'openInterest';
export type SortOrder = 'asc' | 'desc';
export type MarketStatus = 'all' | 'active' | 'closed';

interface FilterState {
  platform: Platform;
  category: string | null;
  sortBy: SortBy;
  sortOrder: SortOrder;
  status: MarketStatus;
  search: string;
  setPlatform: (platform: Platform) => void;
  setCategory: (category: string | null) => void;
  setSortBy: (sortBy: SortBy) => void;
  setSortOrder: (sortOrder: SortOrder) => void;
  setStatus: (status: MarketStatus) => void;
  setSearch: (search: string) => void;
  resetFilters: () => void;
}

const initialState = {
  platform: 'all' as Platform,
  category: null,
  sortBy: 'volume' as SortBy,
  sortOrder: 'desc' as SortOrder,
  status: 'active' as MarketStatus,
  search: '',
};

export const useFilterStore = create<FilterState>((set) => ({
  ...initialState,
  setPlatform: (platform) => set({ platform }),
  setCategory: (category) => set({ category }),
  setSortBy: (sortBy) => set({ sortBy }),
  setSortOrder: (sortOrder) => set({ sortOrder }),
  setStatus: (status) => set({ status }),
  setSearch: (search) => set({ search }),
  resetFilters: () => set(initialState),
}));
