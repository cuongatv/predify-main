import { Metadata } from 'next';
import { MarketDetailContent } from './MarketDetailContent';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata(_props: Props): Promise<Metadata> {
  return {
    title: `Market Details | Predify`,
    description: 'View detailed prediction market information',
  };
}

export default async function MarketDetailPage({ params }: Props) {
  const { id } = await params;
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">
        <MarketDetailContent marketId={id} />
      </main>
      <Footer />
    </div>
  );
}
