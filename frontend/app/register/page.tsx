'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { registerSchema, type RegisterResponse } from '@esgishub/contracts';
import { apiFetch } from '@/lib/api';
import {
  Alert,
  buttonPrimary,
  cardClass,
  inputClass,
} from '@/components/ui';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    username: '',
    fullname: '',
    email: '',
    password: '',
    school: '',
    specialComp: '',
    studyLevel: '',
    number: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const parsed = registerSchema.safeParse({
      username: form.username,
      fullname: form.fullname,
      email: form.email,
      password: form.password,
      school: form.school || undefined,
      specialComp: form.specialComp || undefined,
      studyLevel: form.studyLevel || undefined,
      number: form.number || undefined,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Formulaire invalide');
      return;
    }

    setLoading(true);
    try {
      await apiFetch<RegisterResponse>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      router.push(
        `/verify-email?sent=1&email=${encodeURIComponent(parsed.data.email)}`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Inscription impossible',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[80vh] max-w-3xl items-center px-6 py-16">
      <div className={`${cardClass} w-full`}>
        <Link
          href="/"
          className="text-sm font-semibold text-cyan-400 hover:text-cyan-300"
        >
          ← Retour à l’accueil
        </Link>
        <h1 className="mt-5 text-3xl font-bold text-white">Créer un compte</h1>
        <p className="mt-2 text-sm text-slate-400">
          Rejoignez la communauté EsgisHub et participez aux hackathons.
        </p>

        <form onSubmit={submit} className="mt-8 grid gap-4 sm:grid-cols-2">
          <Field label="Nom d’utilisateur *">
            <input
              className={inputClass}
              value={form.username}
              onChange={(event) => update('username', event.target.value)}
              placeholder="jean_dupont"
              required
            />
          </Field>
          <Field label="Nom complet *">
            <input
              className={inputClass}
              value={form.fullname}
              onChange={(event) => update('fullname', event.target.value)}
              placeholder="Jean Dupont"
              required
            />
          </Field>
          <Field label="Email *">
            <input
              className={inputClass}
              type="email"
              value={form.email}
              onChange={(event) => update('email', event.target.value)}
              placeholder="jean@example.com"
              required
            />
          </Field>
          <Field label="Mot de passe *">
            <input
              className={inputClass}
              type="password"
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
              placeholder="8 caractères minimum"
              required
            />
          </Field>
          <Field label="École">
            <input
              className={inputClass}
              value={form.school}
              onChange={(event) => update('school', event.target.value)}
              placeholder="ESGIS"
            />
          </Field>
          <Field label="Niveau d’études">
            <input
              className={inputClass}
              value={form.studyLevel}
              onChange={(event) => update('studyLevel', event.target.value)}
              placeholder="Licence 3"
            />
          </Field>
          <Field label="Spécialité">
            <input
              className={inputClass}
              value={form.specialComp}
              onChange={(event) => update('specialComp', event.target.value)}
              placeholder="Développement web"
            />
          </Field>
          <Field label="Téléphone">
            <input
              className={inputClass}
              value={form.number}
              onChange={(event) => update('number', event.target.value)}
              placeholder="+2290199871267"
            />
          </Field>

          {error ? (
            <div className="sm:col-span-2">
              <Alert tone="error">{error}</Alert>
            </div>
          ) : null}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className={`${buttonPrimary} w-full`}
            >
              {loading ? 'Inscription…' : 'Créer mon compte'}
            </button>
          </div>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Déjà un compte ?{' '}
          <Link href="/login" className="text-cyan-400">
            Se connecter
          </Link>
        </p>
      </div>
    </main>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-300">
        {label}
      </span>
      {children}
    </label>
  );
}
