'use client';

import { FormEvent, useState } from 'react';
import { apiFetch, apiUpload } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import { AuthGuard } from '@/components/auth-guard';
import {
  Alert,
  Avatar,
  LoadingState,
  PageHeader,
  buttonPrimary,
  cardClass,
  inputClass,
  textareaClass,
} from '@/components/ui';

interface FullUser {
  id: number;
  username: string;
  fullname: string;
  email: string;
  role: string;
  school: string | null;
  specialComp: string | null;
  studyLevel: string | null;
  number: string | null;
  bio: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  profilePicture: string | null;
}

interface MeResponse {
  success: boolean;
  user: FullUser;
}

export default function ProfilePage() {
  return (
    <AuthGuard>
      <ProfileContent />
    </AuthGuard>
  );
}

function ProfileContent() {
  const me = useApi<MeResponse>('/api/users/me');
  const mutation = useMutation();
  const [form, setForm] = useState<Record<string, string> | null>(null);
  const [file, setFile] = useState<File | null>(null);

  if (me.loading) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <LoadingState label="Chargement du profil…" />
      </main>
    );
  }

  if (me.error || !me.data) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <Alert tone="error">{me.error ?? 'Profil introuvable'}</Alert>
      </main>
    );
  }

  const user = me.data.user;
  const values =
    form ?? {
      fullname: user.fullname,
      school: user.school ?? '',
      specialComp: user.specialComp ?? '',
      studyLevel: user.studyLevel ?? '',
      number: user.number ?? '',
      bio: user.bio ?? '',
      githubUrl: user.githubUrl ?? '',
      linkedinUrl: user.linkedinUrl ?? '',
    };

  function update(field: string, value: string) {
    setForm({ ...values, [field]: value });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.run(
      () =>
        apiFetch('/api/users/me', {
          method: 'PATCH',
          body: JSON.stringify({
            fullname: values.fullname,
            school: values.school || undefined,
            specialComp: values.specialComp || undefined,
            studyLevel: values.studyLevel || undefined,
            number: values.number || undefined,
            bio: values.bio || undefined,
            githubUrl: values.githubUrl || undefined,
            linkedinUrl: values.linkedinUrl || undefined,
          }),
        }),
      'Profil mis à jour',
    );
    if (result) {
      setForm(null);
      me.reload();
    }
  }

  async function uploadAvatar(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    const data = new FormData();
    data.append('file', file);
    const result = await mutation.run(
      () => apiUpload('/api/uploads/avatar', data),
      'Avatar mis à jour',
    );
    if (result) {
      setFile(null);
      me.reload();
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <PageHeader
        eyebrow="Compte"
        title="Mon profil"
        description="Vos informations visibles par les organisateurs et les juges."
      />

      {mutation.error ? (
        <div className="mt-6">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
      {mutation.success ? (
        <div className="mt-6">
          <Alert tone="success">{mutation.success}</Alert>
        </div>
      ) : null}

      <section className={`${cardClass} mt-8`}>
        <div className="flex flex-wrap items-center gap-5">
          <Avatar user={user} size={80} />
          <form onSubmit={uploadAvatar} className="flex flex-wrap items-center gap-3">
            <input
              type="file"
              accept="image/*"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="text-sm text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-4 file:py-2 file:text-sm file:text-slate-200"
            />
            <button
              type="submit"
              disabled={!file || mutation.pending}
              className={buttonPrimary}
            >
              Changer l’avatar
            </button>
          </form>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          JPEG, PNG, WEBP ou GIF — 2 Mo maximum.
        </p>
      </section>

      <form onSubmit={save} className={`${cardClass} mt-6`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nom complet">
            <input
              className={inputClass}
              value={values.fullname}
              onChange={(event) => update('fullname', event.target.value)}
              required
            />
          </Field>
          <Field label="Email">
            <input className={`${inputClass} opacity-60`} value={user.email} disabled />
          </Field>
          <Field label="École">
            <input
              className={inputClass}
              value={values.school}
              onChange={(event) => update('school', event.target.value)}
            />
          </Field>
          <Field label="Niveau d’études">
            <input
              className={inputClass}
              value={values.studyLevel}
              onChange={(event) => update('studyLevel', event.target.value)}
            />
          </Field>
          <Field label="Spécialité">
            <input
              className={inputClass}
              value={values.specialComp}
              onChange={(event) => update('specialComp', event.target.value)}
            />
          </Field>
          <Field label="Téléphone">
            <input
              className={inputClass}
              value={values.number}
              onChange={(event) => update('number', event.target.value)}
            />
          </Field>
          <Field label="GitHub">
            <input
              className={inputClass}
              type="url"
              value={values.githubUrl}
              onChange={(event) => update('githubUrl', event.target.value)}
            />
          </Field>
          <Field label="LinkedIn">
            <input
              className={inputClass}
              type="url"
              value={values.linkedinUrl}
              onChange={(event) => update('linkedinUrl', event.target.value)}
            />
          </Field>
        </div>
        <Field label="Bio">
          <textarea
            className={`${textareaClass} mt-2`}
            rows={4}
            value={values.bio}
            onChange={(event) => update('bio', event.target.value)}
            maxLength={1000}
          />
        </Field>
        <button
          type="submit"
          disabled={mutation.pending}
          className={`${buttonPrimary} mt-4`}
        >
          {mutation.pending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </form>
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
