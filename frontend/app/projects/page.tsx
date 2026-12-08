'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import type { AuthUser } from '@esgishub/contracts';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import { statusLabel, statusTone } from '@/lib/format';
import type {
  ChallengeSummary,
  Hackathon,
  Paginated,
  Project,
  Team,
} from '@/lib/types';
import {
  Alert,
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  buttonGhost,
  buttonPrimary,
  cardClass,
  inputClass,
  selectClass,
} from '@/components/ui';

interface MeResponse {
  success: boolean;
  user: AuthUser;
}
interface MyTeamsResponse {
  success: boolean;
  data: { team: Team }[];
}

export default function ProjectsPage() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [status, setStatus] = useState('');
  const [hackathonId, setHackathonId] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);
  if (status) params.set('status', status);
  if (hackathonId) params.set('hackathonId', hackathonId);

  const projects = useApi<Paginated<Project>>(
    `/api/projects?${params.toString()}`,
  );
  const hackathons = useApi<Paginated<Hackathon>>('/api/hackathons?limit=100');
  const me = useApi<MeResponse>('/api/auth/me');
  const myTeams = useApi<MyTeamsResponse>(
    me.data?.user ? `/api/users/${me.data.user.id}/teams` : null,
  );

  const items = projects.data?.items ?? [];
  const ledTeams = (myTeams.data?.data ?? [])
    .map((entry) => entry.team)
    .filter((team) => team.leaderId === me.data?.user.id);

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Réalisations"
        title="Projets"
        description="Les solutions soumises par les équipes, leurs livrables et leurs évaluations."
        actions={
          ledTeams.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowCreate((value) => !value)}
              className={buttonPrimary}
            >
              {showCreate ? 'Fermer le formulaire' : 'Nouveau projet'}
            </button>
          ) : null
        }
      />

      {showCreate && ledTeams.length > 0 ? (
        <CreateProjectForm
          teams={ledTeams}
          onCreated={() => {
            setShowCreate(false);
            projects.reload();
          }}
        />
      ) : null}

      <form
        onSubmit={submit}
        className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
      >
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher un projet…"
          className={`${inputClass} max-w-sm`}
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className={selectClass}
        >
          <option value="">Tous les statuts</option>
          <option value="ongoing">En cours</option>
          <option value="submitted">Soumis</option>
          <option value="validated">Validé</option>
          <option value="rejected">Rejeté</option>
        </select>
        <select
          value={hackathonId}
          onChange={(event) => setHackathonId(event.target.value)}
          className={`${selectClass} max-w-xs`}
        >
          <option value="">Tous les hackathons</option>
          {(hackathons.data?.items ?? []).map((hackathon) => (
            <option key={hackathon.id} value={hackathon.id}>
              {hackathon.name}
            </option>
          ))}
        </select>
        <button type="submit" className={buttonPrimary}>
          Filtrer
        </button>
      </form>

      <div className="mt-8">
        {projects.loading ? (
          <LoadingState label="Chargement des projets…" />
        ) : null}
        {projects.error ? <ErrorState message={projects.error} /> : null}
        {!projects.loading && !projects.error && items.length === 0 ? (
          <EmptyState
            title="Aucun projet"
            description="Les projets apparaîtront dès qu’une équipe aura soumis sa solution."
          />
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          {items.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className={`${cardClass} group transition hover:border-cyan-500/60`}
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold text-white group-hover:text-cyan-300">
                  {project.name}
                </h2>
                <Badge tone={statusTone(project.status)}>
                  {statusLabel(project.status)}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {project.team?.name} · {project.hackathon?.name}
              </p>
              <p className="mt-3 line-clamp-2 text-sm text-slate-400">
                {project.description}
              </p>
              <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {project._count?.evaluations ?? 0} évaluation(s)
                </span>
                <span className="font-semibold text-cyan-300">
                  {project.score ?? '—'} / 100
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}

function CreateProjectForm({
  teams,
  onCreated,
}: {
  teams: Team[];
  onCreated: () => void;
}) {
  const mutation = useMutation();
  const [teamId, setTeamId] = useState(String(teams[0]?.id ?? ''));
  const selectedTeam = teams.find((team) => team.id === Number(teamId));
  const challenges = useApi<Paginated<ChallengeSummary>>(
    selectedTeam ? `/api/challenges?hackathonId=${selectedTeam.hackathonId}&limit=50` : null,
  );
  const [form, setForm] = useState({
    name: '',
    description: '',
    challengeId: '',
    repositoryUrl: '',
    demoUrl: '',
    technologies: '',
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!selectedTeam) return;
    const result = await mutation.run(
      () =>
        apiFetch('/api/projects', {
          method: 'POST',
          body: JSON.stringify({
            name: form.name,
            description: form.description,
            teamId: selectedTeam.id,
            hackathonId: selectedTeam.hackathonId,
            challengeId: Number(form.challengeId),
            repositoryUrl: form.repositoryUrl || undefined,
            demoUrl: form.demoUrl || undefined,
            technologies: form.technologies || undefined,
          }),
        }),
      'Projet créé',
    );
    if (result) onCreated();
  }

  return (
    <form onSubmit={submit} className={`${cardClass} mt-8`}>
      <h2 className="text-lg font-semibold text-white">Soumettre un projet</h2>
      <p className="mt-1 text-sm text-slate-500">
        Un seul projet par équipe et par hackathon. Seul le leader peut le
        créer.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <select
          className={selectClass}
          value={teamId}
          onChange={(event) => setTeamId(event.target.value)}
        >
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name} — {team.hackathon.name}
            </option>
          ))}
        </select>
        <select
          className={selectClass}
          value={form.challengeId}
          onChange={(event) =>
            setForm({ ...form, challengeId: event.target.value })
          }
          required
        >
          <option value="">Choisir un challenge…</option>
          {(challenges.data?.items ?? []).map((challenge) => (
            <option key={challenge.id} value={challenge.id}>
              {challenge.title}
            </option>
          ))}
        </select>
        <input
          className={inputClass}
          placeholder="Nom du projet"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          minLength={3}
          required
        />
        <input
          className={inputClass}
          placeholder="Technologies (ex : Next.js, NestJS)"
          value={form.technologies}
          onChange={(event) =>
            setForm({ ...form, technologies: event.target.value })
          }
        />
        <input
          className={inputClass}
          placeholder="Dépôt GitHub (https://…)"
          type="url"
          value={form.repositoryUrl}
          onChange={(event) =>
            setForm({ ...form, repositoryUrl: event.target.value })
          }
        />
        <input
          className={inputClass}
          placeholder="Démo (https://…)"
          type="url"
          value={form.demoUrl}
          onChange={(event) => setForm({ ...form, demoUrl: event.target.value })}
        />
      </div>
      <textarea
        className={`${inputClass} mt-3`}
        rows={4}
        placeholder="Description du projet"
        value={form.description}
        onChange={(event) =>
          setForm({ ...form, description: event.target.value })
        }
        minLength={3}
        required
      />
      <button
        type="submit"
        className={`${buttonPrimary} mt-3`}
        disabled={mutation.pending}
      >
        {mutation.pending ? 'Création…' : 'Créer le projet'}
      </button>
      {mutation.error ? (
        <div className="mt-3">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
    </form>
  );
}
