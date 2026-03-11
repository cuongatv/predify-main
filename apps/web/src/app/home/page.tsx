import type { Metadata } from 'next';
import { Header, Footer } from '@/components/layout';
import { MarketsContent } from '../markets/MarketsContent';

export const metadata: Metadata = {
  title: 'Markets - Predify | Prediction Market Aggregator',
  description:
    'Explore and compare prediction markets across Polymarket and Kalshi. Track odds, volume, open interest, and trends in real-time.',
  keywords: [
    'prediction markets',
    'polymarket',
    'kalshi',
    'betting odds',
    'market aggregator',
    'trading',
    'forecasting',
  ],
  openGraph: {
    title: 'Markets - Predify',
    description:
      'Explore and compare prediction markets across Polymarket and Kalshi.',
    type: 'website',
    siteName: 'Predify',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Markets - Predify',
    description:
      'Explore and compare prediction markets across Polymarket and Kalshi.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <MarketsContent />
      </main>
      <Footer />
    </div>
  );
}
