import type { Metadata } from 'next';
import './globals.css';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = {
  title: 'EsgisHub — Challenges & Hackathons',
  description:
    'Plateforme de hackathons et de challenges pour les développeurs et les passionnés de cybersécurité.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased">
        <SiteHeader />
        {children}
        <footer className="mt-20 border-t border-slate-800/80 py-8 text-center text-sm text-slate-600">
          EsgisHub v2 — NestJS · Prisma · Next.js
        </footer>
      </body>
    </html>
  );
}
