import type { Metadata } from 'next';
import './globals.css';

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
      <body>{children}</body>
    </html>
  );
}
