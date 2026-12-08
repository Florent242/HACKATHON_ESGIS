'use client';

import { FormEvent, useState } from 'react';
import type { Hackathon } from '@/lib/types';
import {
  Alert,
  buttonPrimary,
  cardClass,
  inputClass,
  selectClass,
  textareaClass,
} from './ui';

export interface HackathonPayload {
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  location?: string;
  maxTeams?: number;
  maxTeamMembers?: number;
  rules: string;
  prizes?: string;
  status: Hackathon['status'];
}

interface FormValues {
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  location: string;
  maxTeams: string;
  maxTeamMembers: string;
  rules: string;
  prizes: string;
  status: Hackathon['status'];
}

const EMPTY: FormValues = {
  name: '',
  description: '',
  startDate: '',
  endDate: '',
  location: '',
  maxTeams: '20',
  maxTeamMembers: '4',
  rules: '',
  prizes: '',
  status: 'active',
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

export function HackathonForm({
  initial,
  submitLabel,
  pending,
  error,
  success,
  onSubmit,
}: {
  initial?: Hackathon;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  success: string | null;
  onSubmit: (payload: HackathonPayload) => void;
}) {
  const [values, setValues] = useState<FormValues>(
    initial
      ? {
          name: initial.name,
          description: initial.description,
          startDate: toLocalInput(initial.startDate),
          endDate: toLocalInput(initial.endDate),
          location: initial.location ?? '',
          maxTeams: String(initial.maxTeams),
          maxTeamMembers: String(initial.maxTeamMembers),
          rules: initial.rules,
          prizes: initial.prizes ?? '',
          status: initial.status,
        }
      : EMPTY,
  );

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit({
      name: values.name,
      description: values.description,
      startDate: new Date(values.startDate).toISOString(),
      endDate: new Date(values.endDate).toISOString(),
      location: values.location || undefined,
      maxTeams: values.maxTeams ? Number(values.maxTeams) : undefined,
      maxTeamMembers: values.maxTeamMembers
        ? Number(values.maxTeamMembers)
        : undefined,
      rules: values.rules,
      prizes: values.prizes || undefined,
      status: values.status,
    });
  }

  return (
    <form onSubmit={submit} className={`${cardClass} space-y-5`}>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block text-sm font-medium text-slate-300 md:col-span-2">
          Nom *
          <input
            className={`${inputClass} mt-2`}
            value={values.name}
            onChange={(event) => update('name', event.target.value)}
            required
            minLength={3}
            maxLength={255}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300 md:col-span-2">
          Description *
          <textarea
            className={`${textareaClass} mt-2`}
            rows={4}
            value={values.description}
            onChange={(event) => update('description', event.target.value)}
            required
            minLength={3}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Début *
          <input
            type="datetime-local"
            className={`${inputClass} mt-2`}
            value={values.startDate}
            onChange={(event) => update('startDate', event.target.value)}
            required
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Fin *
          <input
            type="datetime-local"
            className={`${inputClass} mt-2`}
            value={values.endDate}
            onChange={(event) => update('endDate', event.target.value)}
            required
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Lieu
          <input
            className={`${inputClass} mt-2`}
            value={values.location}
            onChange={(event) => update('location', event.target.value)}
            maxLength={255}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Statut
          <select
            className={`${selectClass} mt-2 w-full`}
            value={values.status}
            onChange={(event) =>
              update('status', event.target.value as Hackathon['status'])
            }
          >
            <option value="draft">Brouillon</option>
            <option value="active">Actif</option>
            <option value="completed">Terminé</option>
            <option value="archived">Archivé</option>
          </select>
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Nombre max d’équipes
          <input
            type="number"
            min={1}
            max={1000}
            className={`${inputClass} mt-2`}
            value={values.maxTeams}
            onChange={(event) => update('maxTeams', event.target.value)}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Membres max par équipe
          <input
            type="number"
            min={1}
            max={50}
            className={`${inputClass} mt-2`}
            value={values.maxTeamMembers}
            onChange={(event) => update('maxTeamMembers', event.target.value)}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300 md:col-span-2">
          Règlement *
          <textarea
            className={`${textareaClass} mt-2`}
            rows={4}
            value={values.rules}
            onChange={(event) => update('rules', event.target.value)}
            required
            minLength={3}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300 md:col-span-2">
          Récompenses
          <textarea
            className={`${textareaClass} mt-2`}
            rows={3}
            value={values.prizes}
            onChange={(event) => update('prizes', event.target.value)}
          />
        </label>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {success ? <Alert tone="success">{success}</Alert> : null}

      <button type="submit" className={buttonPrimary} disabled={pending}>
        {pending ? 'Enregistrement…' : submitLabel}
      </button>
    </form>
  );
}
