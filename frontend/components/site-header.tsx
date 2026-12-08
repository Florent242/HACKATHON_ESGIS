'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import type { AuthUser } from '@esgishub/contracts';
import { apiFetch } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { Avatar, buttonGhost, buttonPrimary } from './ui';

interface MeResponse {
  success: boolean;
  user: AuthUser;
}

const links = [
  { href: '/hackathons', label: 'Hackathons' },
  { href: '/teams', label: 'Équipes' },
  { href: '/challenges', label: 'Challenges' },
  { href: '/projects', label: 'Projets' },
  { href: '/leaderboard', label: 'Classement' },
  { href: '/resources', label: 'Ressources' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { data } = useApi<MeResponse>('/api/auth/me');
  const [open, setOpen] = useState(false);
  const user = data?.user ?? null;

  async function logout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-500 font-black text-slate-950">
            E
          </span>
          <span className="text-lg font-bold text-white">
            Esgis<span className="text-cyan-400">Hub</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive(link.href)
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {link.label}
            </Link>
          ))}
          {user && user.role === 'admin' ? (
            <Link
              href="/admin"
              className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive('/admin')
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Admin
            </Link>
          ) : null}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="flex items-center gap-2 rounded-xl px-2 py-1 transition hover:bg-slate-800/60"
              >
                <Avatar user={user} size={32} />
                <span className="text-sm font-medium text-slate-200">
                  {user.fullname.split(' ')[0]}
                </span>
              </Link>
              <button type="button" onClick={logout} className={buttonGhost}>
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonGhost}>
                Connexion
              </Link>
              <Link href="/register" className={buttonPrimary}>
                Créer un compte
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-200 lg:hidden"
          aria-label="Menu"
        >
          ☰
        </button>
      </div>

      {open ? (
        <div className="border-t border-slate-800 px-6 py-4 lg:hidden">
          <div className="flex flex-col gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(link.href)
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400'
                }`}
              >
                {link.label}
              </Link>
            ))}
            {user && user.role === 'admin' ? (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-400"
              >
                Admin
              </Link>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {user ? (
                <>
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className={buttonGhost}
                  >
                    Mon dashboard
                  </Link>
                  <button type="button" onClick={logout} className={buttonGhost}>
                    Déconnexion
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" className={buttonGhost}>
                    Connexion
                  </Link>
                  <Link href="/register" className={buttonPrimary}>
                    Créer un compte
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
