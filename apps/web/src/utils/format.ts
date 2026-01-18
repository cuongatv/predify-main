/**
 * Format a price/probability value
 * @param value - The price value (0-1 for probability, or dollar amount)
 * @param type - 'probability' or 'currency'
 */
export function formatPrice(
  value: string | number,
  type: 'probability' | 'currency' = 'probability',
): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;

  if (isNaN(num)) return '-';

  if (type === 'probability') {
    return `${(num * 100).toFixed(0)}%`;
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

/**
 * Format large numbers with K, M, B suffixes
 * @param value - The number to format
 */
export function formatVolume(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;

  if (isNaN(num)) return '-';

  if (num >= 1_000_000_000) {
    return `$${(num / 1_000_000_000).toFixed(1)}B`;
  }
  if (num >= 1_000_000) {
    return `$${(num / 1_000_000).toFixed(1)}M`;
  }
  if (num >= 1_000) {
    return `$${(num / 1_000).toFixed(1)}K`;
  }

  return `$${num.toFixed(0)}`;
}

/**
 * Format a date/timestamp
 * @param date - The date to format
 * @param style - 'short', 'medium', or 'long'
 */
export function formatDate(
  date: string | Date,
  style: 'short' | 'medium' | 'long' = 'medium',
): string {
  const d = typeof date === 'string' ? new Date(date) : date;

  if (isNaN(d.getTime())) return '-';

  const optionsMap: Record<typeof style, Intl.DateTimeFormatOptions> = {
    short: { month: 'short', day: 'numeric' },
    medium: { month: 'short', day: 'numeric', year: 'numeric' },
    long: {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    },
  };
  const options = optionsMap[style];

  return new Intl.DateTimeFormat('en-US', options).format(d);
}

/**
 * Format percentage change with + or - sign
 * @param value - The percentage change value
 */
export function formatPercentageChange(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;

  if (isNaN(num)) return '-';

  const sign = num >= 0 ? '+' : '';
  return `${sign}${(num * 100).toFixed(1)}%`;
}
