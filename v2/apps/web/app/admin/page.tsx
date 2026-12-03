'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import {
  formatDateTime,
  statusLabel,
  statusTone,
} from '@/lib/format';
import type {
  AdminStats,
  AdminUser,
  ActivityItem,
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

type Tab = 'stats' | 'users' | 'teams' | 'submissions' | 'activity';

const TABS: { key: Tab; label: string }[] = [
  { key: 'stats', label: 'Vue d’ensemble' },
  { key: 'users', label: 'Utilisateurs' },
  { key: 'teams', label: 'Équipes' },
  { key: 'submissions', label: 'Soumissions' },
  { key: 'activity', label: 'Activité' },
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
        {tab === 'teams' ? <TeamsTab /> : null}
        {tab === 'submissions' ? <SubmissionsTab /> : null}
        {tab === 'activity' ? <ActivityTab /> : null}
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

function ActivityTab() {
  const activity = useApi<Paginated<ActivityItem>>(
    '/api/admin/activity?limit=50',
  );

  if (activity.loading) return <LoadingState label="Chargement…" />;
  if (activity.error) return <ErrorState message={activity.error} />;

  return (
    <div className={cardClass}>
      <ul className="divide-y divide-slate-800">
        {(activity.data?.items ?? []).map((item) => (
          <li key={item.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-200">{item.description}</p>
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
    </div>
  );
}
