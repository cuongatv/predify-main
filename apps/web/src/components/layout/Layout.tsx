import { Header } from './Header';
import { Footer } from './Footer';

interface LayoutProps {
  children: React.ReactNode;
  /** Hide the footer (useful for full-screen pages) */
  hideFooter?: boolean;
  /** Hide the header (useful for auth pages) */
  hideHeader?: boolean;
  /** Custom className for main content area */
  className?: string;
  /** Use full width without max-width constraint */
  fullWidth?: boolean;
}

export function Layout({
  children,
  hideFooter = false,
  hideHeader = false,
  className = '',
  fullWidth = false,
}: LayoutProps) {
  return (
    <div className="flex min-h-screen flex-col">
      {!hideHeader && <Header />}
      <main
        className={`flex-1 ${
          fullWidth ? '' : 'mx-auto w-full max-w-[1440px] px-4 md:px-8'
        } ${className}`}
      >
        {children}
      </main>
      {!hideFooter && <Footer />}
    </div>
  );
}
