'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import type { AuthUser } from '@esgishub/contracts';
import { apiFetch, apiUpload, apiUrl } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import {
  formatBytes,
  formatDateTime,
  statusLabel,
  statusTone,
} from '@/lib/format';
import type {
  Attachment,
  Evaluation,
  Hackathon,
  Project,
} from '@/lib/types';
import {
  Alert,
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  buttonDanger,
  buttonGhost,
  buttonPrimary,
  cardClass,
  inputClass,
  selectClass,
} from '@/components/ui';

interface ProjectResponse {
  success: boolean;
  project: Project;
}
interface AttachmentsResponse {
  success: boolean;
  attachments: Attachment[];
}
interface MeResponse {
  success: boolean;
  user: AuthUser;
}
interface HackathonResponse {
  success: boolean;
  hackathon: Hackathon;
}

export function ProjectDetailView({ id }: { id: number }) {
  const projectQuery = useApi<ProjectResponse>(`/api/projects/${id}`);
  const attachments = useApi<AttachmentsResponse>(
    `/api/projects/${id}/attachments`,
  );
  const me = useApi<MeResponse>('/api/auth/me');
  const project = projectQuery.data?.project;
  const user = me.data?.user;
  const hackathon = useApi<HackathonResponse>(
    project ? `/api/hackathons/${project.hackathonId}` : null,
  );

  const action = useMutation();
  const [file, setFile] = useState<File | null>(null);

  if (projectQuery.loading) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <LoadingState label="Chargement du projet…" />
      </main>
    );
  }

  if (projectQuery.error || !project) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <ErrorState message={projectQuery.error ?? 'Projet introuvable'} />
      </main>
    );
  }

  const isLeader = user?.id === project.team?.leaderId;
  const canUpload = Boolean(
    user && (user.role === 'admin' || isLeader),
  );
  const isJudge = Boolean(user && (user.role === 'judge' || user.role === 'admin'));
  const isHackathonOwner = Boolean(
    user &&
      hackathon.data?.hackathon.createdBy?.id === user.id,
  );
  const canEvaluate = isJudge || isHackathonOwner;

  async function upload(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    const result = await action.run(
      () => apiUpload(`/api/projects/${id}/attachments`, form),
      'Livrable déposé',
    );
    if (result) {
      setFile(null);
      attachments.reload();
    }
  }

  async function removeAttachment(attachmentId: number) {
    const result = await action.run(
      () => apiFetch(`/api/attachments/${attachmentId}`, { method: 'DELETE' }),
      'Livrable supprimé',
    );
    if (result) attachments.reload();
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <PageHeader
        eyebrow={`${project.hackathon?.name ?? 'Projet'}`}
        title={project.name}
        description={project.description}
        actions={
          <>
            <Badge tone={statusTone(project.status)}>
              {statusLabel(project.status)}
            </Badge>
            <Link href="/projects" className={buttonGhost}>
              ← Tous les projets
            </Link>
          </>
        }
      />

      {action.error ? (
        <div className="mt-6">
          <Alert tone="error">{action.error}</Alert>
        </div>
      ) : null}
      {action.success ? (
        <div className="mt-6">
          <Alert tone="success">{action.success}</Alert>
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">Détails</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Info label="Équipe" value={project.team?.name ?? '—'} />
              <Info
                label="Challenge"
                value={project.challenge?.title ?? '—'}
              />
              <Info
                label="Version"
                value={project.version ?? '—'}
              />
              <Info
                label="Score"
                value={`${project.score ?? '—'} / 100`}
              />
              <Info
                label="Technologies"
                value={project.technologies ?? '—'}
              />
              <Info
                label="Évaluations"
                value={String(project._count?.evaluations ?? 0)}
              />
            </dl>

            <div className="mt-6 flex flex-wrap gap-3">
              {project.repositoryUrl ? (
                <a
                  href={project.repositoryUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonGhost}
                >
                  Dépôt
                </a>
              ) : null}
              {project.demoUrl ? (
                <a
                  href={project.demoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonGhost}
                >
                  Démo
                </a>
              ) : null}
              {project.documentationUrl ? (
                <a
                  href={project.documentationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonGhost}
                >
                  Documentation
                </a>
              ) : null}
            </div>
          </section>

          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">Livrables</h2>
            {attachments.loading ? (
              <p className="mt-3 text-sm text-slate-500">Chargement…</p>
            ) : (attachments.data?.attachments ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Aucun livrable déposé.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-800">
                {attachments.data?.attachments.map((attachment) => (
                  <li
                    key={attachment.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <a
                        href={apiUrl(attachment.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-cyan-300 hover:text-cyan-200"
                      >
                        {attachment.originalName}
                      </a>
                      <p className="text-xs text-slate-500">
                        {formatBytes(attachment.size)} ·{' '}
                        {formatDateTime(attachment.createdAt)}
                      </p>
                    </div>
                    {canUpload || attachment.uploadedBy?.id === user?.id ? (
                      <button
                        type="button"
                        onClick={() => removeAttachment(attachment.id)}
                        className="text-xs font-semibold text-red-400 hover:text-red-300"
                      >
                        Supprimer
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}

            {canUpload ? (
              <form onSubmit={upload} className="mt-5 flex flex-wrap items-center gap-3">
                <input
                  type="file"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                  className="text-sm text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-4 file:py-2 file:text-sm file:text-slate-200"
                />
                <button
                  type="submit"
                  disabled={!file || action.pending}
                  className={buttonPrimary}
                >
                  {action.pending ? 'Envoi…' : 'Déposer'}
                </button>
              </form>
            ) : null}
          </section>

          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">Évaluations</h2>
            {(project.evaluations ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Aucune évaluation pour l’instant.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {project.evaluations?.map((evaluation) => (
                  <EvaluationCard key={evaluation.id} evaluation={evaluation} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">Équipe</h2>
            {project.team ? (
              <Link
                href={`/teams/${project.team.id}`}
                className="mt-2 inline-block text-cyan-300 hover:text-cyan-200"
              >
                {project.team.name} →
              </Link>
            ) : (
              <p className="mt-2 text-sm text-slate-500">—</p>
            )}
          </section>

          {canEvaluate ? (
            <>
              <EvaluateForm
                projectId={id}
                onEvaluated={projectQuery.reload}
              />
              <StatusForm
                projectId={id}
                status={project.status}
                onChanged={projectQuery.reload}
              />
            </>
          ) : null}
        </aside>
      </div>
    </main>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-200">{value}</dd>
    </div>
  );
}

function EvaluationCard({ evaluation }: { evaluation: Evaluation }) {
  return (
    <li className="rounded-xl border border-slate-800 p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar user={evaluation.judge} size={32} />
          <div>
            <p className="text-sm font-medium text-slate-100">
              {evaluation.judge.fullname}
            </p>
            <p className="text-xs text-slate-500">
              {formatDateTime(evaluation.createdAt)}
            </p>
          </div>
        </div>
        <span className="text-lg font-bold text-cyan-300">
          {evaluation.score}/100
        </span>
      </div>
      <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">
        {evaluation.criteria}
      </p>
      {evaluation.comments ? (
        <p className="mt-2 whitespace-pre-line text-sm text-slate-300">
          {evaluation.comments}
        </p>
      ) : null}
    </li>
  );
}

function EvaluateForm({
  projectId,
  onEvaluated,
}: {
  projectId: number;
  onEvaluated: () => void;
}) {
  const mutation = useMutation();
  const [form, setForm] = useState({
    score: '80',
    criteria: '',
    comments: '',
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.run(
      () =>
        apiFetch(`/api/projects/${projectId}/evaluations`, {
          method: 'POST',
          body: JSON.stringify({
            score: Number(form.score),
            criteria: form.criteria,
            comments: form.comments || undefined,
          }),
        }),
      'Évaluation enregistrée',
    );
    if (result) {
      setForm({ score: '80', criteria: '', comments: '' });
      onEvaluated();
    }
  }

  return (
    <form onSubmit={submit} className={cardClass}>
      <h2 className="text-lg font-semibold text-white">Évaluer</h2>
      <input
        className={`${inputClass} mt-3`}
        type="number"
        min={0}
        max={100}
        value={form.score}
        onChange={(event) => setForm({ ...form, score: event.target.value })}
        required
      />
      <input
        className={`${inputClass} mt-3`}
        placeholder="Critère (ex : qualité du code)"
        value={form.criteria}
        onChange={(event) => setForm({ ...form, criteria: event.target.value })}
        minLength={3}
        required
      />
      <textarea
        className={`${inputClass} mt-3`}
        rows={3}
        placeholder="Commentaire (facultatif)"
        value={form.comments}
        onChange={(event) => setForm({ ...form, comments: event.target.value })}
      />
      <button
        type="submit"
        disabled={mutation.pending}
        className={`${buttonPrimary} mt-3 w-full`}
      >
        {mutation.pending ? 'Enregistrement…' : 'Enregistrer'}
      </button>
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
    </form>
  );
}

function StatusForm({
  projectId,
  status,
  onChanged,
}: {
  projectId: number;
  status: string;
  onChanged: () => void;
}) {
  const mutation = useMutation();
  const [value, setValue] = useState(status);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.run(
      () =>
        apiFetch(`/api/projects/${projectId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: value }),
        }),
      'Statut mis à jour',
    );
    if (result) onChanged();
  }

  return (
    <form onSubmit={submit} className={cardClass}>
      <h2 className="text-lg font-semibold text-white">Statut du projet</h2>
      <select
        className={`${selectClass} mt-3 w-full`}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      >
        <option value="ongoing">En cours</option>
        <option value="submitted">Soumis</option>
        <option value="validated">Validé</option>
        <option value="rejected">Rejeté</option>
      </select>
      <button
        type="submit"
        disabled={mutation.pending}
        className={`${buttonGhost} mt-3 w-full`}
      >
        Mettre à jour
      </button>
      {mutation.error ? (
        <div className="mt-3">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
    </form>
  );
}
