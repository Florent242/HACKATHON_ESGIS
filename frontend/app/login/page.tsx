'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { loginSchema, type AuthResponse } from '@esgishub/contracts';
import { ApiError, apiFetch } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [unverified, setUnverified] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setUnverified(false);

    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Formulaire invalide');
      return;
    }

    setLoading(true);
    try {
      await apiFetch<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      router.push('/dashboard');
      router.refresh();
    } catch (caught) {
      setUnverified(caught instanceof ApiError && caught.status === 403);
      setError(
        caught instanceof Error ? caught.message : 'Connexion impossible',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <Link
          href="/"
          className="text-sm font-semibold text-cyan-400 hover:text-cyan-300"
        >
          ← Retour à l’accueil
        </Link>

        <h1 className="mt-6 text-3xl font-bold text-white">Connexion</h1>
        <p className="mt-2 text-sm text-slate-400">
          Utilisez votre email ou votre nom d’utilisateur.
        </p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="identifier"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Email ou username
            </label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-cyan-400"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-slate-300"
            >
              Mot de passe
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-cyan-400"
            />
          </div>

          {error ? (
            <div className="space-y-2">
              <p className="rounded-xl border border-red-900 bg-red-950/60 px-4 py-3 text-sm text-red-200">
                {error}
              </p>
              {unverified ? (
                <Link
                  href={`/verify-email?email=${encodeURIComponent(
                    identifier.includes('@') ? identifier : '',
                  )}`}
                  className="block text-sm font-medium text-cyan-400 hover:text-cyan-300"
                >
                  Renvoyer l’email de vérification
                </Link>
              ) : null}
            </div>
          ) : null}

          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-sm text-slate-400 transition hover:text-cyan-300"
            >
              Mot de passe oublié ?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
      </div>
    </main>
  );
}
