'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { AuthUser } from '@esgishub/contracts';
import { apiFetch, ApiError } from '@/lib/api';

interface MeResponse {
  success: boolean;
  user: AuthUser;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    apiFetch<MeResponse>('/api/auth/me')
      .then((data) => {
        if (!cancelled) {
          setUser(data.user);
        }
      })
      .catch((caught) => {
        if (cancelled) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace('/login');
          return;
        }
        setError(
          caught instanceof Error
            ? caught.message
            : 'Impossible de charger le profil',
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="animate-pulse text-slate-400">Chargement du dashboard…</p>
      </main>
    );
  }

  if (error || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <div className="rounded-2xl border border-red-900 bg-red-950/50 p-8 text-center">
          <p className="text-red-200">{error ?? 'Utilisateur introuvable'}</p>
          <Link
            href="/login"
            className="mt-4 inline-block text-sm font-semibold text-cyan-400"
          >
            Retour à la connexion
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">
            Dashboard
          </p>
          <h1 className="mt-3 text-4xl font-bold text-white">
            Bonjour, {user.fullname}
          </h1>
          <p className="mt-2 text-slate-400">
            {user.email} · rôle : <span className="text-slate-200">{user.role}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="rounded-xl border border-slate-700 px-5 py-2 text-sm font-semibold text-slate-200 transition hover:border-red-500 hover:text-red-300"
        >
          Se déconnecter
        </button>
      </div>

      <section className="mt-10 grid gap-4 sm:grid-cols-3">
        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <p className="text-sm text-slate-400">Nom d’utilisateur</p>
          <p className="mt-2 text-lg font-semibold text-white">
            {user.username}
          </p>
        </article>
        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <p className="text-sm text-slate-400">École</p>
          <p className="mt-2 text-lg font-semibold text-white">
            {user.school ?? 'Non renseignée'}
          </p>
        </article>
        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <p className="text-sm text-slate-400">Statut</p>
          <p className="mt-2 text-lg font-semibold text-emerald-400">
            {user.status}
          </p>
        </article>
      </section>

      <p className="mt-10 text-sm text-slate-500">
        Cette page est un squelette. Les modules hackathons, équipes, challenges
        et admin viendront s’y brancher.
      </p>
    </main>
  );
}
