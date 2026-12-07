'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { AuthGuard } from '@/components/auth-guard';
import {
  ChallengeForm,
  type ChallengePayload,
} from '@/components/challenge-form';
import {
  Alert,
  Badge,
  ErrorState,
  LoadingState,
  PageHeader,
  buttonDanger,
  buttonGhost,
  buttonPrimary,
  cardClass,
  inputClass,
  textareaClass,
} from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import type {
  ChallengeDetail,
  Hackathon,
  Paginated,
} from '@/lib/types';

interface ChallengeResponse {
  success: boolean;
  challenge: ChallengeDetail;
}

export function EditChallengeView({ id }: { id: number }) {
  return (
    <AuthGuard roles={['admin', 'organizer']}>
      <EditChallengeContent id={id} />
    </AuthGuard>
  );
}

function EditChallengeContent({ id }: { id: number }) {
  const router = useRouter();
  const query = useApi<ChallengeResponse>(`/api/challenges/${id}`);
  const hackathons = useApi<Paginated<Hackathon>>(
    '/api/hackathons?limit=100',
  );
  const mutation = useMutation();
  const deletion = useMutation();

  async function submit(payload: ChallengePayload) {
    await mutation.run(
      () =>
        apiFetch(`/api/challenges/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),
      'Challenge mis à jour',
    );
    query.reload();
  }

  async function remove() {
    if (
      !window.confirm(
        'Supprimer ce challenge ? Les flags et soumissions associés seront supprimés.',
      )
    ) {
      return;
    }

    const result = await deletion.run(
      () =>
        apiFetch(`/api/challenges/${id}`, {
          method: 'DELETE',
        }),
      'Challenge supprimé',
    );

    if (result !== null) {
      router.push('/challenges');
      router.refresh();
    }
  }

  if (query.loading || hackathons.loading) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <LoadingState label="Chargement du challenge…" />
      </main>
    );
  }

  if (query.error || hackathons.error || !query.data) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <ErrorState
          message={
            query.error ?? hackathons.error ?? 'Challenge introuvable'
          }
        />
      </main>
    );
  }

  const challenge = query.data.challenge;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <PageHeader
        eyebrow="Organisation"
        title={`Modifier ${challenge.title}`}
        description="Ajustez l’énoncé, les points et les flags du challenge."
        actions={
          <>
            <Link href={`/challenges/${id}`} className={buttonGhost}>
              Voir la page
            </Link>
            <button
              type="button"
              onClick={remove}
              className={buttonDanger}
              disabled={deletion.pending}
            >
              {deletion.pending ? 'Suppression…' : 'Supprimer'}
            </button>
          </>
        }
      />

      {deletion.error ? (
        <div className="mt-6">
          <ErrorState message={deletion.error} />
        </div>
      ) : null}

      <div className="mt-8">
        <ChallengeForm
          initial={challenge}
          hackathons={hackathons.data?.items ?? []}
          submitLabel="Enregistrer les modifications"
          pending={mutation.pending}
          error={mutation.error}
          success={mutation.success}
          onSubmit={submit}
        />
      </div>

      <FlagsEditor
        challengeId={id}
        flags={challenge.flags ?? []}
        onChanged={query.reload}
      />
    </main>
  );
}

function FlagsEditor({
  challengeId,
  flags,
  onChanged,
}: {
  challengeId: number;
  flags: { id: number; name: string; points: number; description: string | null }[];
  onChanged: () => void;
}) {
  const mutation = useMutation();
  const deletion = useMutation();
  const [form, setForm] = useState({
    name: '',
    value: '',
    points: '50',
    description: '',
  });

  async function remove(flagId: number) {
    if (!window.confirm('Supprimer ce flag ?')) {
      return;
    }
    const result = await deletion.run(
      () =>
        apiFetch(`/api/challenges/${challengeId}/flags/${flagId}`, {
          method: 'DELETE',
        }),
      'Flag supprimé',
    );
    if (result !== null) {
      onChanged();
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.run(
      () =>
        apiFetch(`/api/challenges/${challengeId}/flags`, {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            value: form.value,
            points: Number(form.points),
            description: form.description || undefined,
          }),
        }),
      'Flag ajouté',
    );

    if (result) {
      setForm({ name: '', value: '', points: '50', description: '' });
      onChanged();
    }
  }

  return (
    <section className={`${cardClass} mt-8`}>
      <h2 className="text-lg font-semibold text-white">Flags</h2>
      <p className="mt-1 text-sm text-slate-500">
        Les flags permettent la validation automatique des réponses.
      </p>

      {flags.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">Aucun flag pour le moment.</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-800">
          {flags.map((flag) => (
            <li
              key={flag.id}
              className="flex flex-wrap items-center justify-between gap-2 py-3"
            >
              <div>
                <p className="text-sm font-medium text-slate-200">
                  {flag.name}
                </p>
                {flag.description ? (
                  <p className="text-xs text-slate-500">{flag.description}</p>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                <Badge>{flag.points} pts</Badge>
                <button
                  type="button"
                  onClick={() => remove(flag.id)}
                  className={buttonDanger}
                  disabled={deletion.pending}
                >
                  Supprimer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-300">
          Nom *
          <input
            className={`${inputClass} mt-2`}
            value={form.name}
            onChange={(event) =>
              setForm((current) => ({ ...current, name: event.target.value }))
            }
            required
            maxLength={255}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Valeur du flag *
          <input
            className={`${inputClass} mt-2`}
            value={form.value}
            onChange={(event) =>
              setForm((current) => ({ ...current, value: event.target.value }))
            }
            placeholder="ESGIS{…}"
            required
            maxLength={255}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Points *
          <input
            type="number"
            min={0}
            max={10000}
            className={`${inputClass} mt-2`}
            value={form.points}
            onChange={(event) =>
              setForm((current) => ({ ...current, points: event.target.value }))
            }
            required
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Description
          <textarea
            className={`${textareaClass} mt-2`}
            rows={2}
            value={form.description}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
          />
        </label>

        <div className="sm:col-span-2">
          {mutation.error ? <Alert tone="error">{mutation.error}</Alert> : null}
          {mutation.success ? (
            <Alert tone="success">{mutation.success}</Alert>
          ) : null}
          <button
            type="submit"
            className={`${buttonPrimary} mt-3`}
            disabled={mutation.pending}
          >
            {mutation.pending ? 'Ajout…' : 'Ajouter le flag'}
          </button>
        </div>
      </form>
    </section>
  );
}
