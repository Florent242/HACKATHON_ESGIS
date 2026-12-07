import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = {
  title: 'EsgisHub — Challenges & Hackathons',
  description:
    'Plateforme de hackathons et de challenges pour les développeurs et les passionnés de cybersécurité.',
};

const FOOTER_LINKS = [
  { href: '/hackathons', label: 'Hackathons' },
  { href: '/challenges', label: 'Challenges' },
  { href: '/resources', label: 'Ressources' },
  { href: '/faq', label: 'FAQ' },
  { href: '/sponsors', label: 'Sponsors' },
  { href: '/contact', label: 'Contact' },
];

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body className="flex min-h-screen flex-col antialiased">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <footer className="mt-20 border-t border-slate-800/80 py-10">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-6 text-center">
            <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2">
              {FOOTER_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="text-sm text-slate-400 transition hover:text-cyan-300"
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <p className="text-sm text-slate-600">
              EsgisHub v2 — NestJS · Prisma · Next.js
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
