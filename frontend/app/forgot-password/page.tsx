'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useMutation } from '@/lib/hooks';
import { Alert, buttonPrimary, cardClass, inputClass } from '@/components/ui';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const mutation = useMutation();

  async function submit(event: FormEvent) {
    event.preventDefault();
    await mutation.run(
      () =>
        apiFetch('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        }),
      'Si un compte correspond à cet email, un lien de réinitialisation vient d’être envoyé.',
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
          Mot de passe oublié
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Saisissez votre email : nous vous enverrons un lien de
          réinitialisation valable une heure.
        </p>

        <form onSubmit={submit} className="mt-8 space-y-5">
          <label className="block text-sm font-medium text-slate-300">
            Email
            <input
              type="email"
              className={`${inputClass} mt-2`}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              placeholder="vous@exemple.com"
              required
            />
          </label>

          {mutation.error ? <Alert tone="error">{mutation.error}</Alert> : null}
          {mutation.success ? (
            <Alert tone="success">{mutation.success}</Alert>
          ) : null}

          <button
            type="submit"
            className={`${buttonPrimary} w-full`}
            disabled={mutation.pending}
          >
            {mutation.pending ? 'Envoi…' : 'Envoyer le lien'}
          </button>
        </form>
      </div>
    </main>
  );
}
