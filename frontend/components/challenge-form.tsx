'use client';

import { FormEvent, useState } from 'react';
import type { ChallengeDetail, Hackathon } from '@/lib/types';
import {
  Alert,
  buttonPrimary,
  cardClass,
  inputClass,
  selectClass,
  textareaClass,
} from './ui';

export interface ChallengePayload {
  title: string;
  type?: string;
  points: number;
  description: string;
  difficulty: ChallengeDetail['difficulty'];
  hackathonId: number;
  technologies?: string[];
}

interface FormValues {
  title: string;
  type: string;
  points: string;
  description: string;
  difficulty: ChallengeDetail['difficulty'];
  hackathonId: string;
  technologies: string;
}

const EMPTY: FormValues = {
  title: '',
  type: '',
  points: '100',
  description: '',
  difficulty: 'easy',
  hackathonId: '',
  technologies: '',
};

export function ChallengeForm({
  initial,
  hackathons,
  initialHackathonId,
  submitLabel,
  pending,
  error,
  success,
  onSubmit,
}: {
  initial?: ChallengeDetail;
  hackathons: Hackathon[];
  initialHackathonId?: number;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  success: string | null;
  onSubmit: (payload: ChallengePayload) => void;
}) {
  const [values, setValues] = useState<FormValues>(
    initial
      ? {
          title: initial.title,
          type: initial.type ?? '',
          points: String(initial.points),
          description: initial.description,
          difficulty: initial.difficulty,
          hackathonId: String(initial.hackathonId ?? initial.hackathon.id),
          technologies: (initial.technologies ?? [])
            .map((tech) => tech.technology.name)
            .join(', '),
        }
      : {
          ...EMPTY,
          hackathonId: initialHackathonId ? String(initialHackathonId) : '',
        },
  );

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const technologies = values.technologies
      .split(',')
      .map((tech) => tech.trim())
      .filter(Boolean);

    onSubmit({
      title: values.title,
      type: values.type || undefined,
      points: Number(values.points),
      description: values.description,
      difficulty: values.difficulty,
      hackathonId: Number(values.hackathonId),
      technologies: technologies.length ? technologies : undefined,
    });
  }

  return (
    <form onSubmit={submit} className={`${cardClass} space-y-5`}>
      <div className="grid gap-5 md:grid-cols-2">
        <label className="block text-sm font-medium text-slate-300 md:col-span-2">
          Titre *
          <input
            className={`${inputClass} mt-2`}
            value={values.title}
            onChange={(event) => update('title', event.target.value)}
            required
            minLength={3}
            maxLength={255}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Hackathon *
          <select
            className={`${selectClass} mt-2 w-full`}
            value={values.hackathonId}
            onChange={(event) => update('hackathonId', event.target.value)}
            required
            disabled={Boolean(initial)}
          >
            <option value="">Sélectionner…</option>
            {hackathons.map((hackathon) => (
              <option key={hackathon.id} value={hackathon.id}>
                {hackathon.name}
              </option>
            ))}
          </select>
          {initial ? (
            <span className="mt-1 block text-xs text-slate-500">
              Le hackathon d’un challenge ne peut pas être changé après création.
            </span>
          ) : null}
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Type
          <input
            className={`${inputClass} mt-2`}
            value={values.type}
            onChange={(event) => update('type', event.target.value)}
            placeholder="web, crypto, pwn…"
            maxLength={255}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Difficulté *
          <select
            className={`${selectClass} mt-2 w-full`}
            value={values.difficulty}
            onChange={(event) =>
              update(
                'difficulty',
                event.target.value as ChallengeDetail['difficulty'],
              )
            }
          >
            <option value="easy">Facile</option>
            <option value="medium">Moyen</option>
            <option value="hard">Difficile</option>
            <option value="insane">Extrême</option>
          </select>
        </label>

        <label className="block text-sm font-medium text-slate-300">
          Points *
          <input
            type="number"
            min={0}
            max={10000}
            className={`${inputClass} mt-2`}
            value={values.points}
            onChange={(event) => update('points', event.target.value)}
            required
          />
        </label>

        <label className="block text-sm font-medium text-slate-300 md:col-span-2">
          Description *
          <textarea
            className={`${textareaClass} mt-2`}
            rows={6}
            value={values.description}
            onChange={(event) => update('description', event.target.value)}
            required
            minLength={3}
          />
        </label>

        <label className="block text-sm font-medium text-slate-300 md:col-span-2">
          Technologies (séparées par des virgules)
          <input
            className={`${inputClass} mt-2`}
            value={values.technologies}
            onChange={(event) => update('technologies', event.target.value)}
            placeholder="React, Node.js, MySQL"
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
