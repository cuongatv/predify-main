// Generic API response wrapper
export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}

// Paginated response
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
  };
}

// API error response
export interface ApiError {
  statusCode: number;
  message: string;
  error?: string;
  details?: Record<string, unknown>;
}

// Query parameters for list endpoints
export interface ListQueryParams {
  limit?: number;
  offset?: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

// Market-specific query parameters
export interface MarketListQueryParams extends ListQueryParams {
  platform?: 'polymarket' | 'kalshi';
  category?: string;
  status?: 'active' | 'closed' | 'resolved';
}

// History query parameters
export interface HistoryQueryParams {
  startDate?: string;
  endDate?: string;
  interval?: '1h' | '1d' | '1w';
}
