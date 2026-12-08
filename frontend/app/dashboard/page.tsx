'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { AuthUser } from '@esgishub/contracts';
import { apiFetch } from '@/lib/api';
import { useApi } from '@/lib/hooks';
import { formatDate, formatDateTime, statusLabel, statusTone } from '@/lib/format';
import type {
  ActivityItem,
  ChallengeSummary,
  DashboardStats,
  NotificationItem,
  Project,
  Team,
} from '@/lib/types';
import { AuthGuard } from '@/components/auth-guard';
import {
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  ProgressBar,
  StatCard,
  buttonGhost,
  cardClass,
} from '@/components/ui';

interface MeResponse {
  success: boolean;
  user: AuthUser;
}
interface DashboardResponse {
  success: boolean;
  data: { stats: DashboardStats; recentActivity: ActivityItem[] };
}
interface MyTeamsResponse {
  success: boolean;
  data: { team: Team }[];
}
interface MyProjectsResponse {
  success: boolean;
  data: Project[];
}
interface ChallengesResponse {
  success: boolean;
  data: ChallengeSummary[];
}
interface ActivitiesResponse {
  success: boolean;
  data: ActivityItem[];
}
interface NotificationsResponse {
  success: boolean;
  items: NotificationItem[];
  unreadCount: number;
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}

function DashboardContent() {
  const router = useRouter();
  const me = useApi<MeResponse>('/api/auth/me');
  const user = me.data?.user;
  const id = user?.id;

  const dashboard = useApi<DashboardResponse>(
    id ? `/api/users/${id}/dashboard` : null,
  );
  const teams = useApi<MyTeamsResponse>(id ? `/api/users/${id}/teams` : null);
  const projects = useApi<MyProjectsResponse>(
    id ? `/api/users/${id}/projects` : null,
  );
  const challenges = useApi<ChallengesResponse>(
    id ? `/api/users/${id}/current-challenges` : null,
  );
  const activities = useApi<ActivitiesResponse>(
    id ? `/api/users/${id}/recent-activities` : null,
  );
  const notifications = useApi<NotificationsResponse>(
    '/api/notifications?limit=5',
  );

  async function logout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      router.replace('/login');
      router.refresh();
    }
  }

  async function markAllRead() {
    await apiFetch('/api/notifications/read-all', { method: 'POST' });
    notifications.reload();
  }

  if (!user) {
    return <LoadingState label="Chargement du profil…" />;
  }

  const stats = dashboard.data?.data.stats;

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex items-center gap-4">
          <Avatar user={user} size={64} />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">
              Dashboard
            </p>
            <h1 className="mt-2 text-3xl font-bold text-white">
              Bonjour, {user.fullname}
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              @{user.username} · {user.email} ·{' '}
              <span className="text-slate-200">{statusLabel(user.role)}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/profile" className={buttonGhost}>
            Modifier mon profil
          </Link>
          <button type="button" onClick={logout} className={buttonGhost}>
            Déconnexion
          </button>
        </div>
      </header>

      {dashboard.loading ? (
        <div className="mt-8">
          <LoadingState label="Chargement des statistiques…" />
        </div>
      ) : null}
      {dashboard.error ? (
        <div className="mt-8">
          <ErrorState message={dashboard.error} />
        </div>
      ) : null}

      {stats ? (
        <>
          <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Points totaux" value={stats.totalPoints} />
            <StatCard
              label="Flags validés"
              value={stats.validatedFlags}
              hint={`${stats.progressPercent}% de progression`}
            />
            <StatCard label="Projets soumis" value={stats.submittedProjects} />
            <StatCard label="Équipes" value={stats.teams} />
          </section>

          <section className={`${cardClass} mt-4`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-white">
                Progression globale
              </h2>
              <span className="text-sm text-cyan-300">
                {stats.progressPercent}%
              </span>
            </div>
            <div className="mt-3">
              <ProgressBar value={stats.progressPercent} />
            </div>
          </section>
        </>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className={cardClass}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-white">Mes équipes</h2>
              <Link href="/teams" className="text-sm text-cyan-400">
                Tout voir
              </Link>
            </div>
            {teams.loading ? (
              <p className="mt-3 text-sm text-slate-500">Chargement…</p>
            ) : (teams.data?.data ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Vous n’êtes dans aucune équipe.{' '}
                <Link href="/hackathons" className="text-cyan-400">
                  Rejoindre un hackathon
                </Link>
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-800">
                {teams.data?.data.map((entry) => (
                  <li
                    key={entry.team.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <Link
                        href={`/teams/${entry.team.id}`}
                        className="font-medium text-slate-100 hover:text-cyan-300"
                      >
                        {entry.team.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {entry.team.hackathon.name}
                      </p>
                    </div>
                    <Badge>
                      {entry.team.leaderId === user.id ? 'Leader' : 'Membre'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cardClass}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-white">Mes projets</h2>
              <Link href="/projects" className="text-sm text-cyan-400">
                Tout voir
              </Link>
            </div>
            {projects.loading ? (
              <p className="mt-3 text-sm text-slate-500">Chargement…</p>
            ) : (projects.data?.data ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Aucun projet pour le moment.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-800">
                {projects.data?.data.map((project) => (
                  <li
                    key={project.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <Link
                        href={`/projects/${project.id}`}
                        className="font-medium text-slate-100 hover:text-cyan-300"
                      >
                        {project.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {project.hackathon?.name}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone={statusTone(project.status)}>
                        {statusLabel(project.status)}
                      </Badge>
                      <span className="text-sm text-cyan-300">
                        {project.score ?? '—'}/100
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">
              Challenges en cours
            </h2>
            {challenges.loading ? (
              <p className="mt-3 text-sm text-slate-500">Chargement…</p>
            ) : (challenges.data?.data ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Aucun challenge en cours.{' '}
                <Link href="/challenges" className="text-cyan-400">
                  Parcourir les challenges
                </Link>
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-800">
                {challenges.data?.data.map((challenge) => (
                  <li
                    key={challenge.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <Link
                      href={`/challenges/${challenge.id}`}
                      className="font-medium text-slate-100 hover:text-cyan-300"
                    >
                      {challenge.title}
                    </Link>
                    <Badge tone={statusTone(challenge.difficulty)}>
                      {statusLabel(challenge.difficulty)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className={cardClass}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-white">
                Notifications
              </h2>
              <div className="flex items-center gap-3">
                <Link
                  href="/notifications"
                  className="text-xs font-semibold text-slate-400 transition hover:text-cyan-300"
                >
                  Voir tout
                </Link>
                {notifications.data && notifications.data.unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={markAllRead}
                    className="text-xs font-semibold text-cyan-400"
                  >
                    Tout lire
                  </button>
                ) : null}
              </div>
            </div>
            {notifications.loading ? (
              <p className="mt-3 text-sm text-slate-500">Chargement…</p>
            ) : (notifications.data?.items ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Aucune notification.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {notifications.data?.items.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-xl border p-3 text-sm ${
                      item.readStatus
                        ? 'border-slate-800 text-slate-400'
                        : 'border-cyan-900 bg-cyan-950/30 text-slate-200'
                    }`}
                  >
                    <p>{item.message}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">
              Activité récente
            </h2>
            {activities.loading ? (
              <p className="mt-3 text-sm text-slate-500">Chargement…</p>
            ) : (activities.data?.data ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Aucune activité récente.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {activities.data?.data.slice(0, 8).map((item) => (
                  <li key={item.id} className="text-sm">
                    <p className="text-slate-300">{item.description}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {dashboard.data?.data.recentActivity ? (
        <p className="mt-8 text-xs text-slate-600">
          Dernière activité :{' '}
          {formatDate(dashboard.data.data.recentActivity[0]?.createdAt)}
        </p>
      ) : null}
    </main>
  );
}
