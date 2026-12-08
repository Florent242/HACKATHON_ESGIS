'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import type { AuthUser } from '@esgishub/contracts';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import {
  formatDate,
  formatDateTime,
  statusLabel,
  statusTone,
} from '@/lib/format';
import type {
  Hackathon,
  LeaderboardRow,
  Message,
  Paginated,
  Phase,
  Resource,
  Team,
} from '@/lib/types';
import {
  Alert,
  Avatar,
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
import { PhasesManager } from '@/components/phases-manager';

interface HackathonResponse {
  success: boolean;
  hackathon: Hackathon;
}
interface LeaderboardResponse {
  success: boolean;
  ranking: LeaderboardRow[];
}
interface PhasesResponse {
  success: boolean;
  phases: Phase[];
}
interface MessagesResponse {
  success: boolean;
  items: Message[];
}
interface ResourcesResponse {
  success: boolean;
  items: Resource[];
}
interface MeResponse {
  success: boolean;
  user: AuthUser;
}

const tabs = [
  { key: 'overview', label: 'Aperçu', manageOnly: false },
  { key: 'teams', label: 'Équipes', manageOnly: false },
  { key: 'leaderboard', label: 'Classement', manageOnly: false },
  { key: 'resources', label: 'Ressources', manageOnly: false },
  { key: 'phases', label: 'Phases', manageOnly: true },
  { key: 'discussion', label: 'Discussion', manageOnly: false },
] as const;

type TabKey = (typeof tabs)[number]['key'];

export function HackathonDetailView({ id }: { id: number }) {
  const [tab, setTab] = useState<TabKey>('overview');

  const detail = useApi<HackathonResponse>(`/api/hackathons/${id}`);
  const leaderboard = useApi<LeaderboardResponse>(
    `/api/hackathons/${id}/leaderboard`,
  );
  const phases = useApi<PhasesResponse>(`/api/hackathons/${id}/phases`);
  const teams = useApi<Paginated<Team>>(
    `/api/teams?hackathonId=${id}&limit=50`,
  );
  const resources = useApi<ResourcesResponse>(
    `/api/hackathons/${id}/resources?limit=50`,
  );
  const messages = useApi<MessagesResponse>(
    `/api/hackathons/${id}/messages?limit=50`,
  );
  const me = useApi<MeResponse>('/api/auth/me');

  const hackathon = detail.data?.hackathon;
  const user = me.data?.user;
  const canManage =
    user?.role === 'admin' || user?.role === 'organizer';

  if (detail.loading) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <LoadingState label="Chargement du hackathon…" />
      </main>
    );
  }

  if (detail.error || !hackathon) {
    return (
      <main className="mx-auto max-w-6xl px-6 py-12">
        <ErrorState message={detail.error ?? 'Hackathon introuvable'} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Hackathon"
        title={hackathon.name}
        description={hackathon.description}
        actions={
          <>
            <Badge tone={statusTone(hackathon.status)}>
              {statusLabel(hackathon.status)}
            </Badge>
            {user &&
            (user.role === 'admin' || user.role === 'organizer') ? (
              <>
                <Link
                  href={`/hackathons/${id}/edit`}
                  className={buttonGhost}
                >
                  Modifier
                </Link>
                <Link href={`/challenges/new?hackathonId=${id}`} className={buttonPrimary}>
                  Nouveau challenge
                </Link>
              </>
            ) : null}
            <Link href="/hackathons" className={buttonGhost}>
              ← Tous les hackathons
            </Link>
          </>
        }
      />

      <div className="mt-8 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {tabs
          .filter((item) => !item.manageOnly || canManage)
          .map((item) => (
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
      </div>

      <div className="mt-8">
        {tab === 'overview' ? (
          <Overview
            hackathon={hackathon}
            phases={phases.data?.phases ?? []}
            phasesLoading={phases.loading}
          />
        ) : null}

        {tab === 'teams' ? (
          <TeamsTab
            hackathon={hackathon}
            teams={teams.data?.items ?? []}
            loading={teams.loading}
            error={teams.error}
            user={user}
            onChanged={teams.reload}
          />
        ) : null}

        {tab === 'leaderboard' ? (
          <LeaderboardTab
            rows={leaderboard.data?.ranking ?? []}
            loading={leaderboard.loading}
            error={leaderboard.error}
          />
        ) : null}

        {tab === 'resources' ? (
          <ResourcesTab
            hackathonId={id}
            resources={resources.data?.items ?? []}
            loading={resources.loading}
            error={resources.error}
            user={user}
            onChanged={resources.reload}
          />
        ) : null}

        {tab === 'phases' ? (
          <PhasesManager
            hackathonId={id}
            phases={phases.data?.phases ?? []}
            loading={phases.loading}
            error={phases.error}
            onChanged={phases.reload}
          />
        ) : null}

        {tab === 'discussion' ? (
          <DiscussionTab
            hackathonId={id}
            messages={messages.data?.items ?? []}
            loading={messages.loading}
            error={messages.error}
            user={user}
            onChanged={messages.reload}
          />
        ) : null}
      </div>
    </main>
  );
}

function Overview({
  hackathon,
  phases,
  phasesLoading,
}: {
  hackathon: Hackathon;
  phases: Phase[];
  phasesLoading: boolean;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-white">Informations</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <Info label="Début" value={formatDate(hackathon.startDate)} />
            <Info label="Fin" value={formatDate(hackathon.endDate)} />
            <Info label="Lieu" value={hackathon.location ?? 'En ligne'} />
            <Info
              label="Équipes"
              value={`${hackathon._count?.teams ?? 0} / ${hackathon.maxTeams}`}
            />
            <Info
              label="Membres par équipe"
              value={String(hackathon.maxTeamMembers)}
            />
            <Info
              label="Challenges"
              value={String(hackathon._count?.challenges ?? 0)}
            />
          </dl>
          <div className="mt-6">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
              Règlement
            </h3>
            <p className="mt-2 whitespace-pre-line text-sm text-slate-300">
              {hackathon.rules}
            </p>
          </div>
          {hackathon.prizes ? (
            <div className="mt-6">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                Récompenses
              </h3>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-300">
                {hackathon.prizes}
              </p>
            </div>
          ) : null}
        </section>

        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-white">Challenges</h2>
          {hackathon.challenges && hackathon.challenges.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-800">
              {hackathon.challenges.map((challenge) => (
                <li
                  key={challenge.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div>
                    <Link
                      href={`/challenges/${challenge.id}`}
                      className="font-medium text-slate-100 hover:text-cyan-300"
                    >
                      {challenge.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {challenge.type ?? 'général'} ·{' '}
                      {statusLabel(challenge.difficulty)}
                    </p>
                  </div>
                  <Badge tone="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
                    {challenge.points} pts
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-slate-500">
              Aucun challenge publié pour le moment.
            </p>
          )}
        </section>
      </div>

      <aside className="space-y-6">
        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-white">Phases</h2>
          {phasesLoading ? (
            <p className="mt-3 text-sm text-slate-500">Chargement…</p>
          ) : phases.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Aucune phase programmée.
            </p>
          ) : (
            <ol className="mt-4 space-y-4">
              {phases
                .slice()
                .sort((a, b) => a.position - b.position)
                .map((phase) => (
                  <li
                    key={phase.id}
                    className="border-l-2 border-cyan-500/50 pl-4"
                  >
                    <p className="font-medium text-slate-100">{phase.name}</p>
                    <p className="text-xs text-slate-500">
                      {formatDate(phase.start)} → {formatDate(phase.end)}
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-wide text-cyan-400">
                      {phase.phaseType}
                      {phase.frozenLeaderboard ? ' · classement gelé' : ''}
                    </p>
                  </li>
                ))}
            </ol>
          )}
        </section>

        <section className={cardClass}>
          <h2 className="text-lg font-semibold text-white">Organisé par</h2>
          {hackathon.createdBy ? (
            <div className="mt-3 flex items-center gap-3">
              <Avatar user={hackathon.createdBy} />
              <div>
                <p className="text-sm font-medium text-slate-100">
                  {hackathon.createdBy.fullname}
                </p>
                <p className="text-xs text-slate-500">
                  @{hackathon.createdBy.username}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">—</p>
          )}
        </section>
      </aside>
    </div>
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

function TeamsTab({
  hackathon,
  teams,
  loading,
  error,
  user,
  onChanged,
}: {
  hackathon: Hackathon;
  teams: Team[];
  loading: boolean;
  error: string | null;
  user?: AuthUser;
  onChanged: () => void;
}) {
  const create = useMutation();
  const join = useMutation();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  const myTeam = user
    ? teams.find((team) => team.members.some((m) => m.userId === user.id))
    : undefined;

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    const result = await create.run(
      () =>
        apiFetch('/api/teams', {
          method: 'POST',
          body: JSON.stringify({ name, hackathonId: hackathon.id }),
        }),
      'Équipe créée',
    );
    if (result) {
      setName('');
      onChanged();
    }
  }

  async function onJoin(event: FormEvent) {
    event.preventDefault();
    const result = await join.run(
      () =>
        apiFetch('/api/teams/join', {
          method: 'POST',
          body: JSON.stringify({ code }),
        }),
      'Vous avez rejoint l’équipe',
    );
    if (result) {
      setCode('');
      onChanged();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        {loading ? <LoadingState label="Chargement des équipes…" /> : null}
        {error ? <ErrorState message={error} /> : null}
        {!loading && teams.length === 0 ? (
          <EmptyState
            title="Aucune équipe inscrite"
            description="Soyez le premier à créer une équipe pour ce hackathon."
          />
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2">
          {teams.map((team) => (
            <Link
              key={team.id}
              href={`/teams/${team.id}`}
              className={`${cardClass} transition hover:border-cyan-500/60`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-white">{team.name}</h3>
                <span className="text-xs text-slate-500">
                  {team._count?.members ?? team.members.length}/
                  {team.hackathon.maxTeamMembers}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Leader : {team.leader.fullname}
              </p>
              <div className="mt-4 flex -space-x-2">
                {team.members.slice(0, 5).map((member) => (
                  <Avatar key={member.id} user={member.user} size={28} />
                ))}
              </div>
            </Link>
          ))}
        </div>
      </div>

      <aside className="space-y-4">
        {myTeam ? (
          <section className={cardClass}>
            <h3 className="font-semibold text-white">Votre équipe</h3>
            <Link
              href={`/teams/${myTeam.id}`}
              className="mt-2 inline-block text-cyan-300 hover:text-cyan-200"
            >
              {myTeam.name} →
            </Link>
          </section>
        ) : (
          <>
            <form onSubmit={onCreate} className={cardClass}>
              <h3 className="font-semibold text-white">Créer une équipe</h3>
              <p className="mt-1 text-xs text-slate-500">
                Vous en deviendrez le leader.
              </p>
              <input
                className={`${inputClass} mt-3`}
                placeholder="Nom de l’équipe"
                value={name}
                onChange={(event) => setName(event.target.value)}
                minLength={3}
                required
              />
              <button
                type="submit"
                disabled={create.pending}
                className={`${buttonPrimary} mt-3 w-full`}
              >
                {create.pending ? 'Création…' : 'Créer'}
              </button>
              {create.error ? (
                <div className="mt-3">
                  <Alert tone="error">{create.error}</Alert>
                </div>
              ) : null}
              {create.success ? (
                <div className="mt-3">
                  <Alert tone="success">{create.success}</Alert>
                </div>
              ) : null}
            </form>

            <form onSubmit={onJoin} className={cardClass}>
              <h3 className="font-semibold text-white">Rejoindre une équipe</h3>
              <p className="mt-1 text-xs text-slate-500">
                Saisissez le code d’invitation fourni par le leader.
              </p>
              <input
                className={`${inputClass} mt-3`}
                placeholder="XXXX-XXXX-XXXX"
                value={code}
                onChange={(event) => setCode(event.target.value.toUpperCase())}
                required
              />
              <button
                type="submit"
                disabled={join.pending}
                className={`${buttonGhost} mt-3 w-full`}
              >
                {join.pending ? 'Connexion…' : 'Rejoindre'}
              </button>
              {join.error ? (
                <div className="mt-3">
                  <Alert tone="error">{join.error}</Alert>
                </div>
              ) : null}
              {join.success ? (
                <div className="mt-3">
                  <Alert tone="success">{join.success}</Alert>
                </div>
              ) : null}
            </form>
          </>
        )}
      </aside>
    </div>
  );
}

function LeaderboardTab({
  rows,
  loading,
  error,
}: {
  rows: LeaderboardRow[];
  loading: boolean;
  error: string | null;
}) {
  if (loading) return <LoadingState label="Chargement du classement…" />;
  if (error) return <ErrorState message={error} />;
  if (rows.length === 0) {
    return (
      <EmptyState
        title="Classement vide"
        description="Les points apparaîtront dès les premières validations de flags."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-900/80 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">#</th>
            <th className="px-4 py-3">Hacker</th>
            <th className="px-4 py-3">École</th>
            <th className="px-4 py-3 text-right">Résolus</th>
            <th className="px-4 py-3 text-right">Points</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {rows.map((row) => (
            <tr key={row.user.id} className="bg-slate-950/40">
              <td className="px-4 py-3 font-semibold text-slate-400">
                {row.rank}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <Avatar user={row.user} size={32} />
                  <div>
                    <p className="font-medium text-slate-100">
                      {row.user.fullname}
                    </p>
                    <p className="text-xs text-slate-500">
                      @{row.user.username}
                    </p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 text-slate-400">
                {row.user.school ?? '—'}
              </td>
              <td className="px-4 py-3 text-right text-slate-300">
                {row.solvedChallenges}
              </td>
              <td className="px-4 py-3 text-right font-semibold text-cyan-300">
                {row.points}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ResourcesTab({
  hackathonId,
  resources,
  loading,
  error,
  user,
  onChanged,
}: {
  hackathonId: number;
  resources: Resource[];
  loading: boolean;
  error: string | null;
  user?: AuthUser;
  onChanged: () => void;
}) {
  const create = useMutation();
  const [form, setForm] = useState({
    title: '',
    type: 'document',
    url: '',
    description: '',
  });
  const canManage = user?.role === 'admin' || user?.role === 'organizer';

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = await create.run(
      () =>
        apiFetch(`/api/hackathons/${hackathonId}/resources`, {
          method: 'POST',
          body: JSON.stringify({
            title: form.title,
            type: form.type,
            url: form.url,
            description: form.description || undefined,
          }),
        }),
      'Ressource ajoutée',
    );
    if (result) {
      setForm({ title: '', type: 'document', url: '', description: '' });
      onChanged();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-3 lg:col-span-2">
        {loading ? <LoadingState label="Chargement des ressources…" /> : null}
        {error ? <ErrorState message={error} /> : null}
        {!loading && resources.length === 0 ? (
          <EmptyState
            title="Aucune ressource"
            description="Les organisateurs peuvent publier guides, liens et outils."
          />
        ) : null}
        {resources.map((resource) => (
          <a
            key={resource.id}
            href={resource.url}
            target="_blank"
            rel="noreferrer"
            className={`${cardClass} block transition hover:border-cyan-500/60`}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-white">{resource.title}</h3>
              <Badge>{resource.type}</Badge>
            </div>
            {resource.description ? (
              <p className="mt-2 text-sm text-slate-400">
                {resource.description}
              </p>
            ) : null}
            <p className="mt-2 truncate text-xs text-cyan-400">
              {resource.url}
            </p>
          </a>
        ))}
      </div>

      {canManage ? (
        <form onSubmit={onSubmit} className={cardClass}>
          <h3 className="font-semibold text-white">Ajouter une ressource</h3>
          <input
            className={`${inputClass} mt-3`}
            placeholder="Titre"
            value={form.title}
            onChange={(event) =>
              setForm({ ...form, title: event.target.value })
            }
            required
          />
          <select
            className={`${selectClass} mt-3 w-full`}
            value={form.type}
            onChange={(event) => setForm({ ...form, type: event.target.value })}
          >
            <option value="document">Document</option>
            <option value="video">Vidéo</option>
            <option value="lien">Lien</option>
            <option value="outil">Outil</option>
            <option value="autre">Autre</option>
          </select>
          <input
            className={`${inputClass} mt-3`}
            placeholder="https://…"
            type="url"
            value={form.url}
            onChange={(event) => setForm({ ...form, url: event.target.value })}
            required
          />
          <textarea
            className={`${inputClass} mt-3`}
            placeholder="Description (facultatif)"
            rows={3}
            value={form.description}
            onChange={(event) =>
              setForm({ ...form, description: event.target.value })
            }
          />
          <button
            type="submit"
            disabled={create.pending}
            className={`${buttonPrimary} mt-3 w-full`}
          >
            {create.pending ? 'Ajout…' : 'Ajouter'}
          </button>
          {create.error ? (
            <div className="mt-3">
              <Alert tone="error">{create.error}</Alert>
            </div>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}

function DiscussionTab({
  hackathonId,
  messages,
  loading,
  error,
  user,
  onChanged,
}: {
  hackathonId: number;
  messages: Message[];
  loading: boolean;
  error: string | null;
  user?: AuthUser;
  onChanged: () => void;
}) {
  const send = useMutation();
  const [text, setText] = useState('');

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = await send.run(
      () =>
        apiFetch(`/api/hackathons/${hackathonId}/messages`, {
          method: 'POST',
          body: JSON.stringify({ message: text }),
        }),
      'Message envoyé',
    );
    if (result) {
      setText('');
      onChanged();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-3 lg:col-span-2">
        {loading ? <LoadingState label="Chargement des messages…" /> : null}
        {error ? <ErrorState message={error} /> : null}
        {!loading && messages.length === 0 ? (
          <EmptyState
            title="Aucun message"
            description="Posez la première question aux participants."
          />
        ) : null}
        {messages.map((message) => (
          <article key={message.id} className={cardClass}>
            <div className="flex items-center gap-3">
              <Avatar user={message.author} size={32} />
              <div>
                <p className="text-sm font-medium text-slate-100">
                  {message.author.fullname}
                </p>
                <p className="text-xs text-slate-500">
                  {formatDateTime(message.sentAt)}
                </p>
              </div>
            </div>
            <p className="mt-3 whitespace-pre-line text-sm text-slate-300">
              {message.message}
            </p>
          </article>
        ))}
      </div>

      <form onSubmit={onSubmit} className={`${cardClass} h-fit`}>
        <h3 className="font-semibold text-white">Écrire un message</h3>
        {user ? (
          <textarea
            className={`${inputClass} mt-3`}
            rows={5}
            placeholder="Votre message…"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={2000}
            required
          />
        ) : (
          <p className="mt-2 text-sm text-slate-500">
            <Link href="/login" className="text-cyan-400">
              Connectez-vous
            </Link>{' '}
            pour participer à la discussion.
          </p>
        )}
        {user ? (
          <button
            type="submit"
            disabled={send.pending}
            className={`${buttonPrimary} mt-3 w-full`}
          >
            {send.pending ? 'Envoi…' : 'Envoyer'}
          </button>
        ) : null}
        {send.error ? (
          <div className="mt-3">
            <Alert tone="error">{send.error}</Alert>
          </div>
        ) : null}
      </form>
    </div>
  );
}
