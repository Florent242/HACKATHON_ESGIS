'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { resendVerificationSchema } from '@esgishub/contracts';
import { apiFetch } from '@/lib/api';
import { Alert, buttonPrimary, cardClass, inputClass } from '@/components/ui';

type VerificationState = 'idle' | 'verifying' | 'success' | 'error';

export function VerifyEmailForm({
  token,
  sent,
  initialEmail,
}: {
  token: string;
  sent: boolean;
  initialEmail: string;
}) {
  const [state, setState] = useState<VerificationState>(
    token ? 'verifying' : 'idle',
  );
  const [message, setMessage] = useState<string | null>(null);
  const [email, setEmail] = useState(initialEmail);
  const [resending, setResending] = useState(false);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) {
      return;
    }
    started.current = true;

    apiFetch('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then(() => setState('success'))
      .catch((caught) => {
        setState('error');
        setMessage(
          caught instanceof Error
            ? caught.message
            : 'Vérification impossible',
        );
      });
  }, [token]);

  async function resend(event: FormEvent) {
    event.preventDefault();
    setResendError(null);
    setResendSuccess(null);

    const parsed = resendVerificationSchema.safeParse({ email });
    if (!parsed.success) {
      setResendError(parsed.error.issues[0]?.message ?? 'Email invalide');
      return;
    }

    setResending(true);
    try {
      await apiFetch('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      setResendSuccess(
        'Si un compte non vérifié correspond à cet email, un nouveau lien vient d’être envoyé.',
      );
    } catch (caught) {
      setResendError(
        caught instanceof Error
          ? caught.message
          : "Envoi de l'email impossible",
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className={`${cardClass} w-full max-w-md`}>
        <Link
          href="/"
          className="text-sm font-semibold text-cyan-400 hover:text-cyan-300"
        >
          ← Retour à l’accueil
        </Link>

        <h1 className="mt-6 text-3xl font-bold text-white">
          {state === 'success'
            ? 'Adresse email vérifiée'
            : 'Vérifiez votre adresse email'}
        </h1>

        {state === 'verifying' ? (
          <p className="mt-3 text-sm text-slate-400">
            Vérification du lien en cours…
          </p>
        ) : null}

        {state === 'success' ? (
          <div className="mt-6 space-y-4">
            <Alert tone="success">
              Votre compte est activé. Vous pouvez maintenant vous connecter.
            </Alert>
            <Link href="/login" className={`${buttonPrimary} w-full`}>
              Se connecter
            </Link>
          </div>
        ) : null}

        {state === 'error' ? (
          <div className="mt-6 space-y-4">
            <Alert tone="error">
              {message ?? 'Lien de vérification invalide ou expiré.'}
            </Alert>
            <p className="text-sm text-slate-400">
              Demandez un nouveau lien ci-dessous.
            </p>
          </div>
        ) : null}

        {state === 'idle' || state === 'error' ? (
          <div className="mt-6">
            {sent && initialEmail ? (
              <div className="mb-5">
                <Alert tone="info">
                  Un email de vérification a été envoyé à{' '}
                  <strong>{initialEmail}</strong>. Ouvrez le lien qu’il contient
                  pour activer votre compte.
                </Alert>
              </div>
            ) : (
              <p className="mb-5 text-sm text-slate-400">
                Saisissez l’adresse email du compte pour recevoir un nouveau
                lien de vérification.
              </p>
            )}

            <form onSubmit={resend} className="space-y-4">
              <label className="block text-sm font-medium text-slate-300">
                Adresse email
                <input
                  type="email"
                  className={`${inputClass} mt-2`}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="jean@example.com"
                  autoComplete="email"
                  required
                  maxLength={255}
                />
              </label>

              {resendError ? <Alert tone="error">{resendError}</Alert> : null}
              {resendSuccess ? (
                <Alert tone="success">{resendSuccess}</Alert>
              ) : null}

              <button
                type="submit"
                disabled={resending}
                className={`${buttonPrimary} w-full`}
              >
                {resending ? 'Envoi…' : 'Renvoyer l’email de vérification'}
              </button>
            </form>
          </div>
        ) : null}

        <p className="mt-6 text-center text-sm text-slate-500">
          Déjà vérifié ?{' '}
          <Link href="/login" className="text-cyan-400">
            Se connecter
          </Link>
        </p>
      </div>
    </main>
  );
}
