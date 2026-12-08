'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useApi } from '@/lib/hooks';
import { formatDate } from '@/lib/format';
import type { Paginated, Team } from '@/lib/types';
import {
  Avatar,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  buttonGhost,
  buttonPrimary,
  cardClass,
  inputClass,
} from '@/components/ui';

export default function TeamsPage() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);

  const { data, error, loading } = useApi<Paginated<Team>>(
    `/api/teams?${params.toString()}`,
  );
  const items = data?.items ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Collectif"
        title="Équipes"
        description="Toutes les équipes engagées, leurs membres et leurs projets."
        actions={
          <Link href="/hackathons" className={buttonGhost}>
            Parcourir les hackathons
          </Link>
        }
      />

      <form
        onSubmit={submit}
        className="mt-8 flex flex-wrap gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-4"
      >
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Rechercher une équipe…"
          className={`${inputClass} max-w-sm`}
        />
        <button type="submit" className={buttonPrimary}>
          Rechercher
        </button>
      </form>

      <div className="mt-8">
        {loading ? <LoadingState label="Chargement des équipes…" /> : null}
        {error ? <ErrorState message={error} /> : null}
        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title="Aucune équipe"
            description="Créez une équipe depuis la page d’un hackathon."
            action={
              <Link href="/hackathons" className={buttonPrimary}>
                Voir les hackathons
              </Link>
            }
          />
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          {items.map((team) => (
            <Link
              key={team.id}
              href={`/teams/${team.id}`}
              className={`${cardClass} transition hover:border-cyan-500/60`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    {team.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {team.hackathon.name}
                  </p>
                </div>
                <span className="rounded-full bg-slate-800/80 px-3 py-1 text-xs text-slate-300">
                  {team._count?.members ?? team.members.length}/
                  {team.hackathon.maxTeamMembers}
                </span>
              </div>

              <div className="mt-4 flex items-center gap-3">
                <div className="flex -space-x-2">
                  {team.members.slice(0, 5).map((member) => (
                    <Avatar key={member.id} user={member.user} size={30} />
                  ))}
                </div>
                <p className="text-xs text-slate-500">
                  Leader : {team.leader.fullname}
                </p>
              </div>

              <p className="mt-4 text-xs text-slate-500">
                Créée le {formatDate(team.createdAt)} ·{' '}
                {team._count?.projects ?? 0} projet(s)
              </p>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
