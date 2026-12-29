import type { Metadata } from 'next';
import { Anek_Latin, Mukta } from 'next/font/google';
import Link from 'next/link';
import { Logo } from '@/components/art';
import { PageCounts } from '@/components/page-counts';
import { Providers } from '@/components/providers';
import { NAME, REPO, SITE } from '@/lib/site';
import './globals.css';

const display = Anek_Latin({ subsets: ['latin', 'latin-ext'], variable: '--font-display' });
const body = Mukta({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '700'],
  variable: '--font-body',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  openGraph: { siteName: NAME, type: 'website', locale: 'en_IN' },
  twitter: { card: 'summary_large_image' },
  title: { default: `${NAME}: what your health policy really covers`, template: `%s | ${NAME}` },
  description: 'Upload your Indian health insurance policy and see what it will not pay for.',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable}`} data-scroll-behavior="smooth">
      <body>
        <header className="bg-ink text-white print:hidden">
          <div className="mx-auto flex w-[min(1160px,100%-2.5rem)] items-center justify-between py-3.5">
            <Link
              href="/"
              className="flex items-center gap-2.5 font-heading text-2xl font-semibold text-white no-underline"
            >
              <Logo />
              {NAME}
            </Link>
            <a href={REPO} className="font-medium text-white">
              GitHub
            </a>
          </div>
        </header>
        <Providers>{children}</Providers>
        {process.env.VERCEL && <PageCounts />}
      </body>
    </html>
  );
}
