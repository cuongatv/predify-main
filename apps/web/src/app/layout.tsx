import { Inter } from 'next/font/google';
import { QueryProvider } from '@/providers/query-provider';
import './global.css';
import { PublicEnv } from '@/public-env';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

export const metadata = {
  title: 'Predify - Prediction Market Aggregator',
  description:
    'Aggregate and compare predictions from Polymarket and Kalshi in one place.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-background font-sans antialiased">
        <PublicEnv />
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
