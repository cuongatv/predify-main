import { Header, Footer } from '@/components/layout';

export const metadata = {
  title: 'Markets - Predify',
  description: 'Browse prediction markets from Polymarket and Kalshi.',
};

export default function MarketsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1 container px-4 py-6">
        <h1 className="text-2xl font-bold mb-6">Prediction Markets</h1>
        <p className="text-muted-foreground">
          Markets will be displayed here. This is a placeholder page.
        </p>
      </main>
      <Footer />
    </div>
  );
}
