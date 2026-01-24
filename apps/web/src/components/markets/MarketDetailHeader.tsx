'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PlatformBadge } from './PlatformLogo';
import { formatVolume, formatDate } from '@/utils/format';
import type { MarketDetail } from '@/hooks/useMarketDetail';

interface Props {
  market: MarketDetail;
}

export function MarketDetailHeader({ market }: Props) {
  const [showFullDescription, setShowFullDescription] = useState(false);

  return (
    <div className="bg-zinc-900 text-white">
      <div className="max-w-[1280px] mx-auto px-4 md:px-8 py-8">
        {/* Back button */}
        <Link
          href="/markets"
          className="inline-flex items-center gap-2 text-zinc-400 hover:text-white mb-4"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Markets</span>
        </Link>

        {/* Title row */}
        <div className="flex items-start gap-4 mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-bold">{market.name}</h1>
              <PlatformBadge platform={market.platform} />
              <Button
                variant="ghost"
                size="icon"
                className="text-zinc-400 hover:text-white"
              >
                <ExternalLink className="h-5 w-5" />
              </Button>
            </div>
            <Badge
              variant="secondary"
              className="bg-green-500/20 text-green-400 border-green-500/30"
            >
              {market.status}
            </Badge>
          </div>
        </div>

        {/* Stats cards */}
        <div className="flex flex-wrap gap-4 mb-6">
          <Card className="bg-white/10 backdrop-blur border-white/20 px-4 py-3 text-white">
            <p className="text-xs text-zinc-400">Volume</p>
            <p className="text-xl font-bold">
              {formatVolume(market.totalVolume)}
            </p>
          </Card>
          <Card className="bg-white/10 backdrop-blur border-white/20 px-4 py-3 text-white">
            <p className="text-xs text-zinc-400">Open Interest</p>
            <p className="text-xl font-bold">
              {formatVolume(market.totalLiquidity)}
            </p>
          </Card>
          <Card className="bg-white/10 backdrop-blur border-white/20 px-4 py-3 text-white">
            <p className="text-xs text-zinc-400">Ends</p>
            <p className="text-xl font-bold">
              {market.event?.endDate ? formatDate(market.event.endDate, 'short') : '-'}
            </p>
          </Card>
        </div>

        {/* Tags */}
        {market.event?.category && (
          <div className="flex flex-wrap gap-2 mb-4">
            <Badge variant="outline" className="border-zinc-600 text-zinc-300">
              {market.event.category}
            </Badge>
          </div>
        )}

        {/* Description */}
        {market.description && (
          <div className="mb-4">
            <p
              className={`text-zinc-300 ${!showFullDescription ? 'line-clamp-2' : ''}`}
            >
              {market.description}
            </p>
            <Button
              variant="link"
              className="text-zinc-400 p-0 h-auto hover:text-white"
              onClick={() => setShowFullDescription(!showFullDescription)}
            >
              {showFullDescription ? <>- Show less</> : <>+ Show more</>}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
