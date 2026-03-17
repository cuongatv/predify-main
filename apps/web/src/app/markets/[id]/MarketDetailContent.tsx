'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useEventGroup } from '@/hooks/useEventGroups';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { formatVolume, formatDate } from '@/utils/format';
import { notFound } from 'next/navigation';
import { CrossPlatformDelta } from '@/components/markets/CrossPlatformDelta';
import { ErrorState } from '@/components/ui/ErrorState';
import type { OutcomeComparison, EventGroupEvent } from '@/hooks/useEventGroups';

interface Props {
  marketId: string;
}

export function MarketDetailContent({ marketId }: Props) {
  const { data: eventGroup, isLoading, error, refetch } = useEventGroup(marketId);

  if (error?.statusCode === 404) {
    notFound();
  }

  if (isLoading) {
    return <MarketDetailSkeleton />;
  }

  if (error) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-16">
        <ErrorState
          title="Market unavailable"
          message="This market is temporarily unavailable. Try again or come back shortly."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  if (!eventGroup) {
    return null;
  }

  const hasBothPlatforms =
    eventGroup.platforms.some((p) => p.platform === 'polymarket') &&
    eventGroup.platforms.some((p) => p.platform === 'kalshi');

  return (
    <div>
      {/* Header */}
      <div className="bg-zinc-900 text-white">
        <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-8">
          {/* Back button */}
          <Link
            href="/home"
            className="inline-flex items-center gap-2 text-zinc-400 hover:text-white mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Markets</span>
          </Link>

          {/* Title row */}
          <div className="flex items-start gap-4 mb-4">
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <h1 className="text-2xl md:text-3xl font-bold">
                  {eventGroup.name}
                </h1>
                {hasBothPlatforms ? (
                  <Badge className="bg-gradient-to-r from-polymarket/20 to-kalshi/20 text-polymarket border-polymarket/30">
                    Cross-Platform
                  </Badge>
                ) : (
                  eventGroup.platforms.map((p) => (
                    <Badge
                      key={p.platform}
                      className={
                        p.platform === 'polymarket'
                          ? 'bg-polymarket/20 text-polymarket border-polymarket/30'
                          : 'bg-kalshi/20 text-kalshi border-kalshi/30'
                      }
                    >
                      {p.platform === 'polymarket' ? 'Polymarket' : 'Kalshi'}
                    </Badge>
                  ))
                )}
              </div>
              {eventGroup.category && (
                <Badge
                  variant="outline"
                  className="border-zinc-600 text-zinc-300"
                >
                  {eventGroup.category}
                </Badge>
              )}
            </div>
          </div>

          {/* Stats cards */}
          <div className="flex flex-wrap gap-4 mb-6">
            <Card className="bg-white/10 backdrop-blur border-white/20 px-4 py-3 text-white">
              <p className="text-xs text-zinc-400">Total Volume</p>
              <p className="text-xl font-bold">
                {formatVolume(eventGroup.totalVolume)}
              </p>
            </Card>
            <Card className="bg-white/10 backdrop-blur border-white/20 px-4 py-3 text-white">
              <p className="text-xs text-zinc-400">Open Interest</p>
              <p className="text-xl font-bold">
                {formatVolume(eventGroup.totalLiquidity)}
              </p>
            </Card>
            <Card className="bg-white/10 backdrop-blur border-white/20 px-4 py-3 text-white">
              <p className="text-xs text-zinc-400">Markets</p>
              <p className="text-xl font-bold">{eventGroup.marketCount}</p>
            </Card>
            <Card className="bg-white/10 backdrop-blur border-white/20 px-4 py-3 text-white">
              <p className="text-xs text-zinc-400">Platforms</p>
              <p className="text-xl font-bold">
                {eventGroup.platforms.length}
              </p>
            </Card>
          </div>

          {/* Description */}
          {eventGroup.description && (
            <p className="text-zinc-300 line-clamp-3">
              {eventGroup.description}
            </p>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-6">
        {/* Platform Comparison Section */}
        {eventGroup.outcomeComparison &&
          eventGroup.outcomeComparison.length > 0 && (
            <section className="mb-8">
              <h2 className="text-2xl font-semibold mb-2">
                Price Comparison
              </h2>
              <p className="text-muted-foreground mb-4">
                Compare prices across platforms for potential arbitrage
                opportunities
              </p>

              {/* Cross-platform delta summary — the killer feature */}
              <CrossPlatformDelta
                outcomeComparison={eventGroup.outcomeComparison}
                className="mb-5 p-3 rounded-lg border border-border bg-muted/30"
              />

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {eventGroup.outcomeComparison.map((comparison) => (
                  <OutcomeComparisonCard
                    key={comparison.outcome}
                    comparison={comparison}
                  />
                ))}
              </div>
            </section>
          )}

        {/* Events by Platform */}
        <section>
          <h2 className="text-2xl font-semibold mb-4">Events by Platform</h2>
          <div className="space-y-6">
            {eventGroup.events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function OutcomeComparisonCard({
  comparison,
}: {
  comparison: OutcomeComparison;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">{comparison.outcome}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {comparison.prices.map((priceData) => {
            const price = priceData.price !== null
              ? (priceData.price * 100).toFixed(0)
              : '-';
            const bid = priceData.bidPrice !== null && priceData.bidPrice !== undefined
              ? (priceData.bidPrice * 100).toFixed(0)
              : null;
            const ask = priceData.askPrice !== null && priceData.askPrice !== undefined
              ? (priceData.askPrice * 100).toFixed(0)
              : null;

            return (
              <div
                key={priceData.marketId}
                className="flex items-center justify-between"
              >
                <Badge
                  variant="secondary"
                  className={
                    priceData.platform === 'polymarket'
                      ? 'bg-polymarket/10 text-polymarket border-0'
                      : 'bg-kalshi/10 text-kalshi border-0'
                  }
                >
                  {priceData.platform === 'polymarket' ? 'Polymarket' : 'Kalshi'}
                </Badge>
                <div className="text-right">
                  <span className="text-lg font-bold">{price}%</span>
                  {bid && ask && (
                    <span className="text-xs text-muted-foreground ml-2">
                      ({bid}¢/{ask}¢)
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function EventCard({ event }: { event: EventGroupEvent }) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-lg">{event.name}</CardTitle>
            {event.description && (
              <p className="text-sm text-muted-foreground mt-1">
                {event.description}
              </p>
            )}
          </div>
          <Badge
            variant="secondary"
            className={
              event.platform === 'polymarket'
                ? 'bg-polymarket/10 text-polymarket border-0'
                : 'bg-kalshi/10 text-kalshi border-0'
            }
          >
            {event.platform === 'polymarket' ? 'Polymarket' : 'Kalshi'}
          </Badge>
        </div>
        <div className="flex items-center gap-4 text-sm text-muted-foreground mt-2">
          <span>Status: {event.status}</span>
          {event.endDate && (
            <span>Ends: {formatDate(event.endDate, 'short')}</span>
          )}
          {event.series && <span>Series: {event.series.name}</span>}
        </div>
      </CardHeader>
      <CardContent>
        {event.markets.map((market) => (
          <div key={market.id} className="mb-4 last:mb-0">
            <h4 className="font-medium mb-2">{market.name}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {/* Polymarket: Display outcomes array */}
              {event.platform === 'polymarket' && market.outcomes && market.outcomePrices && (
                market.outcomes.map((outcome, index) => {
                  const price = market.outcomePrices?.[index] !== null && market.outcomePrices?.[index] !== undefined
                    ? (market.outcomePrices[index] * 100).toFixed(0)
                    : '-';

                  return (
                    <div
                      key={`${market.id}-${outcome}`}
                      className="flex items-center justify-between p-2 rounded-md border border-border"
                    >
                      <span className="text-sm">{outcome}</span>
                      <span className="font-bold">{price}%</span>
                    </div>
                  );
                })
              )}
              {/* Kalshi: Display yes/no prices */}
              {event.platform === 'kalshi' && (
                <>
                  <div className="flex items-center justify-between p-2 rounded-md border border-border">
                    <span className="text-sm">{market.yesSubTitle || 'Yes'}</span>
                    <div className="text-right">
                      {market.yesBid && market.yesAsk ? (
                        <>
                          <span className="font-bold">
                            {((parseFloat(market.yesBid) + parseFloat(market.yesAsk)) / 2 * 100).toFixed(0)}%
                          </span>
                          <div className="text-xs text-muted-foreground">
                            {(parseFloat(market.yesBid) * 100).toFixed(0)}¢/{(parseFloat(market.yesAsk) * 100).toFixed(0)}¢
                          </div>
                        </>
                      ) : (
                        <span className="font-bold">-</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-md border border-border">
                    <span className="text-sm">{market.noSubTitle || 'No'}</span>
                    <div className="text-right">
                      {market.noBid && market.noAsk ? (
                        <>
                          <span className="font-bold">
                            {((parseFloat(market.noBid) + parseFloat(market.noAsk)) / 2 * 100).toFixed(0)}%
                          </span>
                          <div className="text-xs text-muted-foreground">
                            {(parseFloat(market.noBid) * 100).toFixed(0)}¢/{(parseFloat(market.noAsk) * 100).toFixed(0)}¢
                          </div>
                        </>
                      ) : (
                        <span className="font-bold">-</span>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function MarketDetailSkeleton() {
  return (
    <div>
      {/* Header skeleton */}
      <div className="bg-zinc-900 py-8">
        <div className="max-w-[1280px] mx-auto px-4 md:px-8">
          <Skeleton className="h-4 w-32 bg-zinc-700 mb-4" />
          <Skeleton className="h-8 w-96 bg-zinc-700 mb-4" />
          <div className="flex gap-4">
            <Skeleton className="h-20 w-36 bg-zinc-700" />
            <Skeleton className="h-20 w-36 bg-zinc-700" />
            <Skeleton className="h-20 w-36 bg-zinc-700" />
            <Skeleton className="h-20 w-36 bg-zinc-700" />
          </div>
        </div>
      </div>
      {/* Content skeleton */}
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-6">
        <Skeleton className="h-8 w-48 mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-8 w-48 mb-4" />
        <div className="space-y-4">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    </div>
  );
}
