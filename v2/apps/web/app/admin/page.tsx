'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import {
  formatDate,
  formatDateTime,
  statusLabel,
  statusTone,
} from '@/lib/format';
import type {
  AdminChallenge,
  AdminResource,
  AdminStats,
  AdminUser,
  ActivityItem,
  Hackathon,
  Paginated,
  Submission,
  Team,
  UserRole,
} from '@/lib/types';
import { AuthGuard } from '@/components/auth-guard';
import {
  Alert,
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
  buttonGhost,
  buttonPrimary,
  cardClass,
  inputClass,
  selectClass,
} from '@/components/ui';

type Tab =
  | 'stats'
  | 'users'
  | 'hackathons'
  | 'challenges'
  | 'teams'
  | 'submissions'
  | 'resources'
  | 'logs';

const TABS: { key: Tab; label: string }[] = [
  { key: 'stats', label: 'Vue d’ensemble' },
  { key: 'users', label: 'Utilisateurs' },
  { key: 'hackathons', label: 'Hackathons' },
  { key: 'challenges', label: 'Challenges' },
  { key: 'teams', label: 'Équipes' },
  { key: 'submissions', label: 'Soumissions' },
  { key: 'resources', label: 'Ressources' },
  { key: 'logs', label: 'Journal' },
];

export default function AdminPage() {
  return (
    <AuthGuard roles={['admin']}>
      <AdminContent />
    </AuthGuard>
  );
}

function AdminContent() {
  const [tab, setTab] = useState<Tab>('stats');

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Administration"
        title="Espace admin"
        description="Pilotez les utilisateurs, les équipes, les soumissions et surveillez l’activité."
      />

      <nav className="mt-8 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === item.key
                ? 'bg-cyan-500/15 text-cyan-300'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="mt-8">
        {tab === 'stats' ? <StatsTab /> : null}
        {tab === 'users' ? <UsersTab /> : null}
        {tab === 'hackathons' ? <HackathonsTab /> : null}
        {tab === 'challenges' ? <ChallengesTab /> : null}
        {tab === 'teams' ? <TeamsTab /> : null}
        {tab === 'submissions' ? <SubmissionsTab /> : null}
        {tab === 'resources' ? <ResourcesTab /> : null}
        {tab === 'logs' ? <LogsTab /> : null}
      </div>
    </main>
  );
}

function StatsTab() {
  const { data, error, loading } = useApi<{ success: boolean } & AdminStats>(
    '/api/admin/stats',
  );

  if (loading) return <LoadingState label="Chargement des statistiques…" />;
  if (error) return <ErrorState message={error} />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Utilisateurs"
          value={data.users.total}
          hint={`${data.users.active} actifs · ${data.users.judges} juges`}
        />
        <StatCard
          label="Hackathons"
          value={data.hackathons.total}
          hint={`${data.hackathons.active} actifs`}
        />
        <StatCard label="Équipes" value={data.teams} />
        <StatCard label="Challenges" value={data.challenges} />
        <StatCard label="Projets" value={data.projects} />
        <StatCard
          label="Soumissions"
          value={data.submissions.total}
          hint={`${data.submissions.pending} en attente`}
        />
        <StatCard label="Flags validés" value={data.validatedFlags} />
        <StatCard
          label="Score moyen"
          value={data.averageProjectScore}
          hint="sur 100"
        />
      </section>

      <section className={cardClass}>
        <h2 className="text-lg font-semibold text-white">
          Challenges populaires
        </h2>
        {data.popularChallenges.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Aucun challenge.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-800">
            {data.popularChallenges.map((challenge) => (
              <li
                key={challenge.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div>
                  <Link
                    href={`/challenges/${challenge.id}`}
                    className="text-sm font-medium text-slate-100 hover:text-cyan-300"
                  >
                    {challenge.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {challenge.hackathon?.name}
                  </p>
                </div>
                <span className="text-sm text-slate-400">
                  {challenge._count?.solves ?? 0} résolutions
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={cardClass}>
        <h2 className="text-lg font-semibold text-white">Activité récente</h2>
        <ul className="mt-3 space-y-2">
          {data.recentActivity.slice(0, 10).map((item) => (
            <li key={item.id} className="text-sm text-slate-300">
              <span className="text-slate-500">
                {formatDateTime(item.createdAt)} ·{' '}
              </span>
              {item.description}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function UsersTab() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const mutation = useMutation();

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);
  if (role) params.set('role', role);
  if (status) params.set('status', status);

  const users = useApi<Paginated<AdminUser>>(
    `/api/admin/users?${params.toString()}`,
  );

  async function changeRole(user: AdminUser, next: string) {
    const result = await mutation.run(
      () =>
        apiFetch(`/api/admin/users/${user.id}/role`, {
          method: 'PATCH',
          body: JSON.stringify({ role: next }),
        }),
      `Rôle de ${user.fullname} mis à jour`,
    );
    if (result) users.reload();
  }

  async function changeStatus(user: AdminUser, next: string) {
    const result = await mutation.run(
      () =>
        apiFetch(`/api/admin/users/${user.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status: next }),
        }),
      `Statut de ${user.fullname} mis à jour`,
    );
    if (result) users.reload();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  return (
    <div>
      <form
        onSubmit={submit}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
      >
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Rechercher (nom, email…)"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className={selectClass}
          value={role}
          onChange={(event) => setRole(event.target.value)}
        >
          <option value="">Tous les rôles</option>
          <option value="admin">Admin</option>
          <option value="organizer">Organisateur</option>
          <option value="judge">Juge</option>
          <option value="participant">Participant</option>
        </select>
        <select
          className={selectClass}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">Tous les statuts</option>
          <option value="active">Actif</option>
          <option value="inactive">Inactif</option>
        </select>
        <button type="submit" className={buttonPrimary}>
          Filtrer
        </button>
      </form>

      {mutation.error ? (
        <div className="mt-4">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
      {mutation.success ? (
        <div className="mt-4">
          <Alert tone="success">{mutation.success}</Alert>
        </div>
      ) : null}

      {users.loading ? (
        <div className="mt-6">
          <LoadingState label="Chargement des utilisateurs…" />
        </div>
      ) : null}
      {users.error ? (
        <div className="mt-6">
          <ErrorState message={users.error} />
        </div>
      ) : null}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-800">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-900/80 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Utilisateur</th>
              <th className="px-4 py-3">Rôle</th>
              <th className="px-4 py-3">Statut</th>
              <th className="px-4 py-3">Inscrit le</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {(users.data?.items ?? []).map((user) => (
              <tr key={user.id}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar user={user} size={30} />
                    <div>
                      <p className="text-sm text-slate-100">{user.fullname}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <select
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                    value={user.role}
                    onChange={(event) =>
                      changeRole(user, event.target.value as UserRole)
                    }
                  >
                    <option value="admin">Admin</option>
                    <option value="organizer">Organisateur</option>
                    <option value="judge">Juge</option>
                    <option value="participant">Participant</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      changeStatus(
                        user,
                        user.status === 'active' ? 'inactive' : 'active',
                      )
                    }
                  >
                    <Badge tone={statusTone(user.status)}>
                      {statusLabel(user.status)}
                    </Badge>
                  </button>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {formatDateTime(user.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function HackathonsTab() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [statsId, setStatsId] = useState<number | null>(null);
  const mutation = useMutation();

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);

  const hackathons = useApi<Paginated<Hackathon>>(
    `/api/admin/hackathons?${params.toString()}`,
  );

  async function changeStatus(hackathon: Hackathon, status: string) {
    const result = await mutation.run(
      () =>
        apiFetch(`/api/admin/hackathons/${hackathon.id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),
      `Statut de ${hackathon.name} mis à jour`,
    );
    if (result) hackathons.reload();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  return (
    <div>
      <form
        onSubmit={submit}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
      >
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Rechercher un hackathon…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <button type="submit" className={buttonPrimary}>
          Filtrer
        </button>
      </form>

      {mutation.error ? (
        <div className="mt-4">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
      {mutation.success ? (
        <div className="mt-4">
          <Alert tone="success">{mutation.success}</Alert>
        </div>
      ) : null}

      {hackathons.loading ? (
        <div className="mt-6">
          <LoadingState label="Chargement des hackathons…" />
        </div>
      ) : null}
      {hackathons.error ? (
        <div className="mt-6">
          <ErrorState message={hackathons.error} />
        </div>
      ) : null}

      <div className="mt-6 space-y-3">
        {(hackathons.data?.items ?? []).length === 0 &&
        !hackathons.loading ? (
          <EmptyState title="Aucun hackathon" />
        ) : null}

        {hackathons.data?.items.map((hackathon) => (
          <div key={hackathon.id} className={cardClass}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <Link
                  href={`/hackathons/${hackathon.id}`}
                  className="text-lg font-semibold text-white hover:text-cyan-300"
                >
                  {hackathon.name}
                </Link>
                <p className="mt-1 text-xs text-slate-500">
                  {formatDate(hackathon.startDate)} →{' '}
                  {formatDate(hackathon.endDate)}
                  {hackathon.location ? ` · ${hackathon.location}` : ''}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {hackathon._count?.teams ?? 0} équipes ·{' '}
                  {hackathon._count?.participants ?? 0} participants ·{' '}
                  {hackathon._count?.challenges ?? 0} challenges
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setStatsId(statsId === hackathon.id ? null : hackathon.id)
                  }
                  className={buttonGhost}
                >
                  {statsId === hackathon.id ? 'Masquer stats' : 'Statistiques'}
                </button>
                <Badge tone={statusTone(hackathon.status)}>
                  {statusLabel(hackathon.status)}
                </Badge>
                <select
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200"
                  value={hackathon.status}
                  onChange={(event) =>
                    changeStatus(hackathon, event.target.value)
                  }
                  disabled={mutation.pending}
                >
                  <option value="draft">Brouillon</option>
                  <option value="active">Actif</option>
                  <option value="completed">Terminé</option>
                  <option value="archived">Archivé</option>
                </select>
              </div>
            </div>
            {statsId === hackathon.id ? (
              <HackathonStatsPanel id={hackathon.id} />
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function ChallengesTab() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [statsId, setStatsId] = useState<number | null>(null);

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);

  const challenges = useApi<Paginated<AdminChallenge>>(
    `/api/admin/challenges?${params.toString()}`,
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  return (
    <div>
      <form
        onSubmit={submit}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
      >
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Rechercher un challenge…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <button type="submit" className={buttonPrimary}>
          Filtrer
        </button>
      </form>

      {challenges.loading ? (
        <div className="mt-6">
          <LoadingState label="Chargement des challenges…" />
        </div>
      ) : null}
      {challenges.error ? (
        <div className="mt-6">
          <ErrorState message={challenges.error} />
        </div>
      ) : null}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-800">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-900/80 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Challenge</th>
              <th className="px-4 py-3">Hackathon</th>
              <th className="px-4 py-3">Difficulté</th>
              <th className="px-4 py-3">Points</th>
              <th className="px-4 py-3">Activité</th>
              <th className="px-4 py-3">Stats</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {(challenges.data?.items ?? []).map((challenge) => (
              <tr key={challenge.id}>
                <td className="px-4 py-3">
                  <Link
                    href={`/challenges/${challenge.id}`}
                    className="font-medium text-slate-100 hover:text-cyan-300"
                  >
                    {challenge.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {challenge.type ?? 'Général'}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs text-slate-400">
                  {challenge.hackathon?.name ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={statusTone(challenge.difficulty)}>
                    {statusLabel(challenge.difficulty)}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-slate-300">
                  {challenge.points}
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {challenge._count?.submissions ?? 0} soumissions ·{' '}
                  {challenge._count?.solves ?? 0} résolutions
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      setStatsId(
                        statsId === challenge.id ? null : challenge.id,
                      )
                    }
                    className={buttonGhost}
                  >
                    {statsId === challenge.id ? 'Masquer' : 'Voir'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {statsId !== null ? <ChallengeStatsPanel id={statsId} /> : null}
    </div>
  );
}

function TeamsTab() {
  const teams = useApi<Paginated<Team>>('/api/admin/teams?limit=50');

  if (teams.loading) return <LoadingState label="Chargement des équipes…" />;
  if (teams.error) return <ErrorState message={teams.error} />;
  if ((teams.data?.items ?? []).length === 0) {
    return <EmptyState title="Aucune équipe" />;
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {teams.data?.items.map((team) => (
        <div key={team.id} className={cardClass}>
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/teams/${team.id}`}
              className="font-semibold text-white hover:text-cyan-300"
            >
              {team.name}
            </Link>
            <span className="text-xs text-slate-500">
              {team._count?.members ?? 0} membres
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {team.hackathon?.name} · leader {team.leader.fullname}
          </p>
        </div>
      ))}
    </div>
  );
}

function SubmissionsTab() {
  const [status, setStatus] = useState('');
  const mutation = useMutation();
  const params = new URLSearchParams({ limit: '50' });
  if (status) params.set('status', status);
  const submissions = useApi<Paginated<Submission>>(
    `/api/admin/submissions?${params.toString()}`,
  );

  async function review(submission: Submission, next: 'active' | 'rejected') {
    const result = await mutation.run(
      () =>
        apiFetch(`/api/challenges/submissions/${submission.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            status: next,
            points: next === 'active' ? submission.challenge.points : 0,
          }),
        }),
      next === 'active' ? 'Soumission validée' : 'Soumission rejetée',
    );
    if (result) submissions.reload();
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <select
          className={selectClass}
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">Toutes les soumissions</option>
          <option value="pending">En attente</option>
          <option value="active">Validées</option>
          <option value="rejected">Rejetées</option>
        </select>
        <Link href="/projects" className={buttonGhost}>
          Voir les projets
        </Link>
      </div>

      {mutation.error ? (
        <div className="mt-4">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}

      {submissions.loading ? (
        <div className="mt-6">
          <LoadingState label="Chargement des soumissions…" />
        </div>
      ) : null}
      {submissions.error ? (
        <div className="mt-6">
          <ErrorState message={submissions.error} />
        </div>
      ) : null}

      <div className="mt-6 space-y-3">
        {(submissions.data?.items ?? []).map((submission) => (
          <div key={submission.id} className={cardClass}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-100">
                  {submission.challenge.title}
                </p>
                <p className="text-xs text-slate-500">
                  {submission.user.fullname} ·{' '}
                  {submission.challenge.hackathon.name} ·{' '}
                  {formatDateTime(submission.createdAt)}
                </p>
              </div>
              <Badge tone={statusTone(submission.status)}>
                {statusLabel(submission.status)}
              </Badge>
            </div>
            <p className="mt-3 line-clamp-3 whitespace-pre-line break-words text-sm text-slate-400">
              {submission.submissionValue}
            </p>
            {submission.status === 'pending' ? (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => review(submission, 'active')}
                  className={buttonPrimary}
                  disabled={mutation.pending}
                >
                  Valider
                </button>
                <button
                  type="button"
                  onClick={() => review(submission, 'rejected')}
                  className={buttonGhost}
                  disabled={mutation.pending}
                >
                  Rejeter
                </button>
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function ResourcesTab() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [type, setType] = useState('');
  const mutation = useMutation();

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);
  if (type) params.set('type', type);

  const resources = useApi<Paginated<AdminResource>>(
    `/api/admin/resources?${params.toString()}`,
  );

  async function remove(resource: AdminResource) {
    if (
      !window.confirm(
        `Supprimer la ressource « ${resource.title} » ? Cette action est définitive.`,
      )
    ) {
      return;
    }

    const result = await mutation.run(
      () =>
        apiFetch(`/api/resources/${resource.id}`, {
          method: 'DELETE',
        }),
      'Ressource supprimée',
    );
    if (result) resources.reload();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  return (
    <div>
      <form
        onSubmit={submit}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
      >
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Rechercher une ressource…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className={selectClass}
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          <option value="">Tous les types</option>
          <option value="document">Document</option>
          <option value="video">Vidéo</option>
          <option value="lien">Lien</option>
          <option value="outil">Outil</option>
          <option value="autre">Autre</option>
        </select>
        <button type="submit" className={buttonPrimary}>
          Filtrer
        </button>
      </form>

      {mutation.error ? (
        <div className="mt-4">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
      {mutation.success ? (
        <div className="mt-4">
          <Alert tone="success">{mutation.success}</Alert>
        </div>
      ) : null}

      {resources.loading ? (
        <div className="mt-6">
          <LoadingState label="Chargement des ressources…" />
        </div>
      ) : null}
      {resources.error ? (
        <div className="mt-6">
          <ErrorState message={resources.error} />
        </div>
      ) : null}

      <div className="mt-6 space-y-3">
        {(resources.data?.items ?? []).length === 0 && !resources.loading ? (
          <EmptyState
            title="Aucune ressource"
            description="Les ressources se créent depuis la page d’un hackathon."
          />
        ) : null}

        {resources.data?.items.map((resource) => (
          <div key={resource.id} className={cardClass}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{resource.type}</Badge>
                  <Link
                    href={`/hackathons/${resource.hackathon.id}`}
                    className="text-xs text-cyan-300 hover:text-cyan-200"
                  >
                    {resource.hackathon.name}
                  </Link>
                </div>
                <a
                  href={resource.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 block break-words text-sm font-medium text-slate-100 hover:text-cyan-300"
                >
                  {resource.title}
                </a>
                {resource.description ? (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                    {resource.description}
                  </p>
                ) : null}
                <p className="mt-2 text-xs text-slate-500">
                  {resource.createdBy.fullname} ·{' '}
                  {formatDateTime(resource.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remove(resource)}
                className={buttonGhost}
                disabled={mutation.pending}
              >
                Supprimer
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const LEVEL_TONE: Record<string, string> = {
  info: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  warning: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  error: 'border-red-500/40 bg-red-500/10 text-red-300',
};

function LogsTab() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [level, setLevel] = useState('');

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);
  if (level) params.set('level', level);

  const activity = useApi<Paginated<ActivityItem>>(
    `/api/admin/activity?${params.toString()}`,
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  return (
    <div>
      <form
        onSubmit={submit}
        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
      >
        <input
          className={`${inputClass} max-w-xs`}
          placeholder="Rechercher dans le journal…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className={selectClass}
          value={level}
          onChange={(event) => setLevel(event.target.value)}
        >
          <option value="">Tous les niveaux</option>
          <option value="info">Info</option>
          <option value="warning">Avertissement</option>
          <option value="error">Erreur</option>
        </select>
        <button type="submit" className={buttonPrimary}>
          Filtrer
        </button>
      </form>

      {activity.loading ? (
        <div className="mt-6">
          <LoadingState label="Chargement du journal…" />
        </div>
      ) : null}
      {activity.error ? (
        <div className="mt-6">
          <ErrorState message={activity.error} />
        </div>
      ) : null}

      <div className={`${cardClass} mt-6`}>
        {(activity.data?.items ?? []).length === 0 ? (
          <p className="text-sm text-slate-500">Aucune entrée.</p>
        ) : (
          <ul className="divide-y divide-slate-800">
            {(activity.data?.items ?? []).map((item) => (
              <li key={item.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={LEVEL_TONE[item.level] ?? undefined}>
                      {item.level}
                    </Badge>
                    <p className="text-sm text-slate-200">
                      {item.description}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500">
                    {formatDateTime(item.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {item.user ? `${item.user.fullname} · ` : ''}
                  {item.action}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

interface HackathonStatsData {
  hackathon: { id: number; name: string };
  teams: number;
  participants: number;
  challenges: number;
  projects: number;
  submissions: number;
  solves: number;
  challengesByDifficulty: { difficulty: string; count: number }[];
  averageProjectScore: number;
}

function HackathonStatsPanel({ id }: { id: number }) {
  const stats = useApi<{ success: boolean } & HackathonStatsData>(
    `/api/admin/hackathons/${id}/stats`,
  );

  if (stats.loading) {
    return (
      <div className="mt-4 border-t border-slate-800 pt-4">
        <LoadingState label="Chargement des statistiques…" />
      </div>
    );
  }

  if (stats.error || !stats.data) {
    return (
      <div className="mt-4 border-t border-slate-800 pt-4">
        <ErrorState message={stats.error ?? 'Statistiques indisponibles'} />
      </div>
    );
  }

  const data = stats.data;

  return (
    <div className="mt-4 border-t border-slate-800 pt-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Équipes" value={data.teams} />
        <StatCard label="Participants" value={data.participants} />
        <StatCard label="Challenges" value={data.challenges} />
        <StatCard label="Projets" value={data.projects} />
        <StatCard label="Soumissions" value={data.submissions} />
        <StatCard label="Résolutions" value={data.solves} />
        <StatCard
          label="Score projet moyen"
          value={Math.round(data.averageProjectScore * 100) / 100}
        />
      </div>

      {data.challengesByDifficulty.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {data.challengesByDifficulty.map((row) => (
            <Badge key={row.difficulty}>
              {statusLabel(row.difficulty)} : {row.count}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}

interface ChallengeStatsData {
  challenge: { id: number; title: string };
  solves: number;
  validatedFlags: number;
  projects: number;
  submissionsByStatus: { status: string; count: number }[];
}

function ChallengeStatsPanel({ id }: { id: number }) {
  const stats = useApi<{ success: boolean } & ChallengeStatsData>(
    `/api/admin/challenges/${id}/stats`,
  );

  if (stats.loading) {
    return (
      <div className="mt-4">
        <LoadingState label="Chargement des statistiques…" />
      </div>
    );
  }

  if (stats.error || !stats.data) {
    return (
      <div className="mt-4">
        <ErrorState message={stats.error ?? 'Statistiques indisponibles'} />
      </div>
    );
  }

  const data = stats.data;

  return (
    <div className={`${cardClass} mt-4`}>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
        {data.challenge.title}
      </h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Résolutions" value={data.solves} />
        <StatCard label="Flags validés" value={data.validatedFlags} />
        <StatCard label="Projets" value={data.projects} />
        <StatCard
          label="Soumissions"
          value={data.submissionsByStatus.reduce(
            (total, row) => total + row.count,
            0,
          )}
        />
      </div>

      {data.submissionsByStatus.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {data.submissionsByStatus.map((row) => (
            <Badge key={row.status}>
              {statusLabel(row.status)} : {row.count}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}
