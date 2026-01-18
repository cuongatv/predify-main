import { Header, Footer } from '@/components/layout';
import { MarketsContent } from './MarketsContent';

export const metadata = {
  title: 'Markets - Predify',
  description:
    'Explore prediction markets across Polymarket and Kalshi. Compare odds, volume, and trends.',
};

export default function MarketsPage() {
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
