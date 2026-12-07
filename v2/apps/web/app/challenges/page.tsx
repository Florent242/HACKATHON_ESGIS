'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useApi } from '@/lib/hooks';
import { statusLabel, statusTone } from '@/lib/format';
import type {
  ChallengeSummary,
  Hackathon,
  Paginated,
} from '@/lib/types';
import {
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

export default function ChallengesPage() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [hackathonId, setHackathonId] = useState('');

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);
  if (difficulty) params.set('difficulty', difficulty);
  if (hackathonId) params.set('hackathonId', hackathonId);

  const { data, error, loading } = useApi<Paginated<ChallengeSummary>>(
    `/api/challenges?${params.toString()}`,
  );
  const hackathons = useApi<Paginated<Hackathon>>('/api/hackathons?limit=100');
  const me = useApi<{ user: { role: string } }>('/api/auth/me');
  const canManage =
    me.data?.user.role === 'admin' || me.data?.user.role === 'organizer';
  const items = data?.items ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Défis"
        title="Challenges"
        description="Défis web, crypto, forensics, algorithmique… validez vos flags et gagnez des points."
        actions={
          <>
            {canManage ? (
              <Link href="/challenges/new" className={buttonPrimary}>
                Nouveau challenge
              </Link>
            ) : null}
            <Link href="/leaderboard" className={buttonGhost}>
              Voir le classement
            </Link>
          </>
        }
      />

      <form
        onSubmit={submit}
        className="mt-8 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
      >
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher un challenge…"
          className={`${inputClass} max-w-sm`}
        />
        <select
          value={difficulty}
          onChange={(event) => setDifficulty(event.target.value)}
          className={selectClass}
        >
          <option value="">Toutes difficultés</option>
          <option value="easy">Facile</option>
          <option value="medium">Moyen</option>
          <option value="hard">Difficile</option>
          <option value="insane">Extrême</option>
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
        {loading ? <LoadingState label="Chargement des challenges…" /> : null}
        {error ? <ErrorState message={error} /> : null}
        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title="Aucun challenge trouvé"
            description="Essayez d’élargir vos filtres."
          />
        ) : null}

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((challenge) => (
            <Link
              key={challenge.id}
              href={`/challenges/${challenge.id}`}
              className={`${cardClass} group flex flex-col transition hover:border-cyan-500/60`}
            >
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold text-white group-hover:text-cyan-300">
                  {challenge.title}
                </h2>
                <Badge tone={statusTone(challenge.difficulty)}>
                  {statusLabel(challenge.difficulty)}
                </Badge>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                {challenge.hackathon?.name ?? 'Hackathon'}
              </p>
              {challenge.description ? (
                <p className="mt-3 line-clamp-2 text-sm text-slate-400">
                  {challenge.description}
                </p>
              ) : null}
              <div className="mt-auto pt-4">
                <div className="flex flex-wrap gap-1.5">
                  {(challenge.technologies ?? []).slice(0, 4).map((tech) => (
                    <span
                      key={tech.technology.id}
                      className="rounded bg-slate-800/80 px-2 py-0.5 text-[11px] text-slate-400"
                    >
                      {tech.technology.name}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span>{challenge._count?.solves ?? 0} résolutions</span>
                  <span className="font-semibold text-cyan-300">
                    {challenge.points} pts
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
