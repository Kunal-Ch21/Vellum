import type { Metadata, Viewport } from 'next';
import './globals.css';
import './studio-glass.css';
import './workspace-refined.css';
import './interaction-polish.css';
export const metadata: Metadata = {
  title: 'Vellum — A little space for big ideas',
  description: 'A local-first notes studio for code, data, and curious thinking.',
  manifest: '/manifest.json',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Vellum' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#f5f5f7' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="paper" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
