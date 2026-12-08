'use client';

import { FormEvent, useState } from 'react';
import {
  Alert,
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  buttonDanger,
  buttonGhost,
  buttonPrimary,
  cardClass,
  inputClass,
  selectClass,
} from './ui';
import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useApi, useMutation } from '@/lib/hooks';
import type { Phase } from '@/lib/types';

interface PhasesResponse {
  success: boolean;
  phases: Phase[];
}

interface Qualification {
  id: number;
  userId: number;
  qualifiedAt: string;
  user: {
    id: number;
    username: string;
    fullname: string;
    email: string;
    school: string | null;
  };
}

interface QualificationsResponse {
  success: boolean;
  qualifications: Qualification[];
}

interface Participant {
  id: number;
  userId: number;
  user: {
    id: number;
    username: string;
    fullname: string;
    email: string;
    school: string | null;
  };
}

interface ParticipantsResponse {
  success: boolean;
  participants: Participant[];
}

interface PhaseFormValues {
  name: string;
  phaseType: 'open' | 'qualification';
  start: string;
  end: string;
  position: string;
  frozenLeaderboard: boolean;
}

const EMPTY_PHASE: PhaseFormValues = {
  name: '',
  phaseType: 'open',
  start: '',
  end: '',
  position: '0',
  frozenLeaderboard: false,
};

function toLocalInput(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function PhasesManager({
  hackathonId,
  phases,
  loading,
  error,
  onChanged,
}: {
  hackathonId: number;
  phases: Phase[];
  loading: boolean;
  error: string | null;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);

  if (loading) {
    return <LoadingState label="Chargement des phases…" />;
  }

  if (error) {
    return <ErrorState message={error} />;
  }

  return (
    <div className="space-y-6">
      <section className={cardClass}>
        <h2 className="text-lg font-semibold text-white">Nouvelle phase</h2>
        <p className="mt-1 text-sm text-slate-500">
          Organisez l’événement en étapes (ouverture, qualification) avec des
          dates et un ordre d’affichage.
        </p>
        <PhaseForm
          hackathonId={hackathonId}
          onSuccess={onChanged}
          submitLabel="Créer la phase"
        />
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-white">Phases programmées</h2>

        {phases.length === 0 ? (
          <EmptyState
            title="Aucune phase"
            description="Créez une première phase pour structurer le hackathon."
          />
        ) : (
          <ul className="space-y-4">
            {phases
              .slice()
              .sort((a, b) => a.position - b.position)
              .map((phase) => (
                <li key={phase.id} className={cardClass}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-100">
                        {phase.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDateTime(phase.start)} →{' '}
                        {formatDateTime(phase.end)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge>
                          {phase.phaseType === 'qualification'
                            ? 'Qualification'
                            : 'Ouverte'}
                        </Badge>
                        <Badge>Position {phase.position}</Badge>
                        {phase.frozenLeaderboard ? (
                          <Badge>Classement gelé</Badge>
                        ) : null}
                        {phase._count ? (
                          <Badge>
                            {phase._count.qualifications} qualifié(s)
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing(editing === phase.id ? null : phase.id)
                        }
                        className={buttonGhost}
                      >
                        {editing === phase.id ? 'Fermer' : 'Modifier'}
                      </button>
                      <DeletePhaseButton
                        phaseId={phase.id}
                        onDeleted={onChanged}
                      />
                    </div>
                  </div>

                  {editing === phase.id ? (
                    <div className="mt-4 border-t border-slate-800 pt-4">
                      <PhaseForm
                        hackathonId={hackathonId}
                        phase={phase}
                        onSuccess={() => {
                          setEditing(null);
                          onChanged();
                        }}
                        submitLabel="Enregistrer"
                      />
                    </div>
                  ) : null}

                  {phase.phaseType === 'qualification' ? (
                    <PhaseQualifications
                      hackathonId={hackathonId}
                      phaseId={phase.id}
                      onQualified={onChanged}
                    />
                  ) : null}
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function PhaseForm({
  hackathonId,
  phase,
  submitLabel,
  onSuccess,
}: {
  hackathonId: number;
  phase?: Phase;
  submitLabel: string;
  onSuccess: () => void;
}) {
  const mutation = useMutation();
  const [values, setValues] = useState<PhaseFormValues>(
    phase
      ? {
          name: phase.name,
          phaseType: phase.phaseType as 'open' | 'qualification',
          start: toLocalInput(phase.start),
          end: toLocalInput(phase.end),
          position: String(phase.position),
          frozenLeaderboard: phase.frozenLeaderboard,
        }
      : EMPTY_PHASE,
  );

  function update<K extends keyof PhaseFormValues>(
    key: K,
    value: PhaseFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();

    const payload = {
      name: values.name,
      phaseType: values.phaseType,
      start: new Date(values.start).toISOString(),
      end: new Date(values.end).toISOString(),
      position: Number(values.position),
      frozenLeaderboard: values.frozenLeaderboard,
    };

    const result = await mutation.run(
      () =>
        phase
          ? apiFetch(`/api/phases/${phase.id}`, {
              method: 'PATCH',
              body: JSON.stringify(payload),
            })
          : apiFetch(`/api/hackathons/${hackathonId}/phases`, {
              method: 'POST',
              body: JSON.stringify(payload),
            }),
      phase ? 'Phase mise à jour' : 'Phase créée',
    );

    if (result) {
      if (!phase) {
        setValues(EMPTY_PHASE);
      }
      onSuccess();
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="block text-sm font-medium text-slate-300 md:col-span-2">
          Nom *
          <input
            className={`${inputClass} mt-2`}
            value={values.name}
            onChange={(event) => update('name', event.target.value)}
            required
            minLength={2}
            maxLength={255}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Type *
          <select
            className={`${selectClass} mt-2 w-full`}
            value={values.phaseType}
            onChange={(event) =>
              update(
                'phaseType',
                event.target.value as PhaseFormValues['phaseType'],
              )
            }
          >
            <option value="open">Ouverte</option>
            <option value="qualification">Qualification</option>
          </select>
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Position
          <input
            type="number"
            min={0}
            className={`${inputClass} mt-2`}
            value={values.position}
            onChange={(event) => update('position', event.target.value)}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Début *
          <input
            type="datetime-local"
            className={`${inputClass} mt-2`}
            value={values.start}
            onChange={(event) => update('start', event.target.value)}
            required
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Fin *
          <input
            type="datetime-local"
            className={`${inputClass} mt-2`}
            value={values.end}
            onChange={(event) => update('end', event.target.value)}
            required
          />
        </label>

        <label className="flex items-center gap-3 text-sm font-medium text-slate-300 md:col-span-2">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-700 bg-slate-900"
            checked={values.frozenLeaderboard}
            onChange={(event) =>
              update('frozenLeaderboard', event.target.checked)
            }
          />
          Geler le classement pendant cette phase
        </label>
      </div>

      {mutation.error ? <Alert tone="error">{mutation.error}</Alert> : null}
      {mutation.success ? (
        <Alert tone="success">{mutation.success}</Alert>
      ) : null}

      <button type="submit" className={buttonPrimary} disabled={mutation.pending}>
        {mutation.pending ? 'Enregistrement…' : submitLabel}
      </button>
    </form>
  );
}

function DeletePhaseButton({
  phaseId,
  onDeleted,
}: {
  phaseId: number;
  onDeleted: () => void;
}) {
  const mutation = useMutation();

  async function remove() {
    if (!window.confirm('Supprimer cette phase ?')) {
      return;
    }
    const result = await mutation.run(
      () => apiFetch(`/api/phases/${phaseId}`, { method: 'DELETE' }),
      'Phase supprimée',
    );
    if (result !== null) {
      onDeleted();
    }
  }

  return (
    <button
      type="button"
      onClick={remove}
      className={buttonDanger}
      disabled={mutation.pending}
    >
      {mutation.pending ? 'Suppression…' : 'Supprimer'}
    </button>
  );
}

function PhaseQualifications({
  hackathonId,
  phaseId,
  onQualified,
}: {
  hackathonId: number;
  phaseId: number;
  onQualified: () => void;
}) {
  const qualifications = useApi<QualificationsResponse>(
    `/api/hackathons/${hackathonId}/phases/${phaseId}/qualifications`,
  );
  const participants = useApi<ParticipantsResponse>(
    `/api/hackathons/${hackathonId}/participants`,
  );
  const mutation = useMutation();
  const [userId, setUserId] = useState('');

  const qualifiedIds = new Set(
    (qualifications.data?.qualifications ?? []).map((item) => item.userId),
  );
  const candidates = (participants.data?.participants ?? []).filter(
    (participant) => !qualifiedIds.has(participant.userId ?? participant.user.id),
  );

  async function qualify(event: FormEvent) {
    event.preventDefault();
    if (!userId) {
      return;
    }

    const result = await mutation.run(
      () =>
        apiFetch(`/api/hackathons/${hackathonId}/phases/${phaseId}/qualify`, {
          method: 'POST',
          body: JSON.stringify({ userId: Number(userId) }),
        }),
      'Participant qualifié',
    );

    if (result) {
      setUserId('');
      qualifications.reload();
      onQualified();
    }
  }

  return (
    <div className="mt-4 border-t border-slate-800 pt-4">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
        Qualifications
      </h3>

      {qualifications.loading ? (
        <p className="mt-3 text-sm text-slate-500">Chargement…</p>
      ) : null}
      {qualifications.error ? (
        <p className="mt-3 text-sm text-red-300">{qualifications.error}</p>
      ) : null}

      {(qualifications.data?.qualifications ?? []).length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">
          Aucun participant qualifié pour le moment.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-800">
          {(qualifications.data?.qualifications ?? []).map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 py-2"
            >
              <div>
                <p className="text-sm text-slate-200">{item.user.fullname}</p>
                <p className="text-xs text-slate-500">
                  @{item.user.username}
                  {item.user.school ? ` · ${item.user.school}` : ''}
                </p>
              </div>
              <span className="text-xs text-slate-500">
                {formatDateTime(item.qualifiedAt)}
              </span>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={qualify} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="block flex-1 text-sm font-medium text-slate-300">
          Qualifier un participant
          <select
            className={`${selectClass} mt-2 w-full`}
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            disabled={participants.loading}
          >
            <option value="">Sélectionner…</option>
            {candidates.map((participant) => (
              <option
                key={participant.id}
                value={participant.userId ?? participant.user.id}
              >
                {participant.user.fullname} (@{participant.user.username})
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className={buttonPrimary}
          disabled={mutation.pending || !userId}
        >
          {mutation.pending ? 'Qualification…' : 'Qualifier'}
        </button>
      </form>

      {mutation.error ? (
        <div className="mt-3">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
      {mutation.success ? (
        <div className="mt-3">
          <Alert tone="success">{mutation.success}</Alert>
        </div>
      ) : null}
    </div>
  );
}
