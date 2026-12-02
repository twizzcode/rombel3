import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Toaster } from 'sonner';
import './globals.css';

const geist = localFont({
  src: '../node_modules/next/dist/next-devtools/server/font/geist-latin.woff2',
  weight: '100 900',
  variable: '--font-geist',
});

export const metadata: Metadata = {
  title: { default: 'Votify — Your Class. Your Choice. Your Vote.', template: '%s · Votify' },
  description: 'Tentukan siapa yang paling layak mendapatkan spotlight di rombelmu!',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" className={geist.variable}><body>{children}<Toaster theme="dark" richColors position="top-center" /></body></html>;
}
