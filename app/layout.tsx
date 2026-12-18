import './globals.css';
import type { Metadata } from 'next';
import { StoreProvider } from '@/lib/store';
import Shell from '@/components/Shell';

export const metadata: Metadata = {
  title: { default: 'Waymark Dealer Hub', template: '%s | Waymark Dealer Hub' },
  description: 'Fictional dealer warranty & parts portal used as a computer-use testing ground.',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
