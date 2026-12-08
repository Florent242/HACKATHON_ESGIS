'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useMutation } from '@/lib/hooks';
import { Alert, buttonPrimary, cardClass, inputClass } from '@/components/ui';

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const mutation = useMutation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLocalError(null);

    if (password.length < 8) {
      setLocalError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/.test(password)) {
      setLocalError(
        'Le mot de passe doit contenir au moins une minuscule, une majuscule et un chiffre.',
      );
      return;
    }
    if (password !== confirmation) {
      setLocalError('Les deux mots de passe ne correspondent pas.');
      return;
    }

    await mutation.run(
      () =>
        apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token, password }),
        }),
      'Mot de passe réinitialisé. Vous pouvez maintenant vous connecter.',
    );
  }

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6 py-16">
        <div className={`${cardClass} w-full max-w-md`}>
          <h1 className="text-2xl font-bold text-white">
            Lien de réinitialisation invalide
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Ce lien est incomplet ou expiré. Demandez-en un nouveau.
          </p>
          <Link href="/forgot-password" className={`${buttonPrimary} mt-6`}>
            Demander un nouveau lien
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className={`${cardClass} w-full max-w-md`}>
        <Link
          href="/login"
          className="text-sm font-semibold text-cyan-400 hover:text-cyan-300"
        >
          ← Retour à la connexion
        </Link>

        <h1 className="mt-6 text-3xl font-bold text-white">
          Nouveau mot de passe
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Choisissez un mot de passe robuste. Toutes vos sessions existantes
          seront déconnectées.
        </p>

        {mutation.success ? (
          <div className="mt-8 space-y-4">
            <Alert tone="success">{mutation.success}</Alert>
            <Link href="/login" className={`${buttonPrimary} w-full`}>
              Se connecter
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-5">
            <label className="block text-sm font-medium text-slate-300">
              Nouveau mot de passe
              <input
                type="password"
                className={`${inputClass} mt-2`}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
              />
            </label>

            <label className="block text-sm font-medium text-slate-300">
              Confirmation
              <input
                type="password"
                className={`${inputClass} mt-2`}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={72}
              />
            </label>

            {localError ? <Alert tone="error">{localError}</Alert> : null}
            {mutation.error ? (
              <Alert tone="error">{mutation.error}</Alert>
            ) : null}

            <button
              type="submit"
              className={`${buttonPrimary} w-full`}
              disabled={mutation.pending}
            >
              {mutation.pending ? 'Réinitialisation…' : 'Réinitialiser'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
