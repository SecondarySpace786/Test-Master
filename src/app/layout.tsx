import type { Metadata } from 'next';
import { Poppins, Geist_Mono } from 'next/font/google';
import './globals.css';

const poppins = Poppins({
  variable: '--font-poppins',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'VeriCheck — Text & Voice Passage Evaluator',
  description:
    'Upload reference notes (Images, PDF, Word, Excel/CSV) and evaluate your written or spoken passages with instant diffing, grammar analysis, and AI-ready checks.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${poppins.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans bg-slate-50 text-slate-900 dark:bg-[#070b14] dark:text-slate-100 selection:bg-violet-500/20 selection:text-violet-700 dark:selection:text-violet-300">
        {children}
      </body>
    </html>
  );
}
