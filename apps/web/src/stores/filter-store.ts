'use client';

import { create } from 'zustand';

export type Platform = 'all' | 'polymarket' | 'kalshi';
export type SortBy = 'volume' | 'volume24h' | 'volume1w' | 'volume1m' | 'createdAt' | 'endDate' | 'name' | 'openInterest';
export type SortOrder = 'asc' | 'desc';
export type MarketStatus = 'all' | 'active' | 'closed';
export type VolumePeriod = '24h' | '1w' | '1m';

interface FilterState {
  platform: Platform;
  category: string | null;
  sortBy: SortBy;
  sortOrder: SortOrder;
  status: MarketStatus;
  search: string;
  volumePeriod: VolumePeriod;
  setPlatform: (platform: Platform) => void;
  setCategory: (category: string | null) => void;
  setSortBy: (sortBy: SortBy) => void;
  setSortOrder: (sortOrder: SortOrder) => void;
  setStatus: (status: MarketStatus) => void;
  setSearch: (search: string) => void;
  setVolumePeriod: (period: VolumePeriod) => void;
  resetFilters: () => void;
}

const initialState = {
  platform: 'all' as Platform,
  category: null,
  sortBy: 'volume24h' as SortBy,
  sortOrder: 'desc' as SortOrder,
  status: 'active' as MarketStatus,
  search: '',
  volumePeriod: '24h' as VolumePeriod,
};

export const useFilterStore = create<FilterState>((set) => ({
  ...initialState,
  setPlatform: (platform) => set({ platform }),
  setCategory: (category) => set({ category }),
  setSortBy: (sortBy) => set({ sortBy }),
  setSortOrder: (sortOrder) => set({ sortOrder }),
  setStatus: (status) => set({ status }),
  setSearch: (search) => set({ search }),
  setVolumePeriod: (volumePeriod) => set({ volumePeriod }),
  resetFilters: () => set(initialState),
}));
