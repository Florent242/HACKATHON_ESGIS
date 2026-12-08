'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { useApi } from '@/lib/hooks';
import { formatDate, statusLabel, statusTone } from '@/lib/format';
import type { Hackathon, Paginated } from '@/lib/types';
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

export default function HackathonsPage() {
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [status, setStatus] = useState('');

  const params = new URLSearchParams({ limit: '50' });
  if (applied) params.set('search', applied);
  if (status) params.set('status', status);

  const { data, error, loading } = useApi<Paginated<Hackathon>>(
    `/api/hackathons?${params.toString()}`,
  );
  const me = useApi<{ user: { role: string } }>('/api/auth/me');
  const canManage =
    me.data?.user.role === 'admin' || me.data?.user.role === 'organizer';

  function submit(event: FormEvent) {
    event.preventDefault();
    setApplied(search.trim());
  }

  const items = data?.items ?? [];

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Événements"
        title="Hackathons"
        description="Tous les hackathons ouverts : équipes, challenges, phases et classements."
        actions={
          <>
            {canManage ? (
              <Link href="/hackathons/new" className={buttonPrimary}>
                Nouveau hackathon
              </Link>
            ) : null}
            <Link href="/teams" className={buttonGhost}>
              Voir les équipes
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
          placeholder="Rechercher un hackathon…"
          className={`${inputClass} max-w-sm`}
        />
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className={selectClass}
        >
          <option value="">Tous les statuts</option>
          <option value="draft">Brouillon</option>
          <option value="active">Actif</option>
          <option value="completed">Terminé</option>
          <option value="archived">Archivé</option>
        </select>
        <button type="submit" className={buttonPrimary}>
          Filtrer
        </button>
        {applied || status ? (
          <button
            type="button"
            className={buttonGhost}
            onClick={() => {
              setSearch('');
              setApplied('');
              setStatus('');
            }}
          >
            Réinitialiser
          </button>
        ) : null}
      </form>

      <div className="mt-8">
        {loading ? <LoadingState label="Chargement des hackathons…" /> : null}
        {error ? <ErrorState message={error} /> : null}
        {!loading && !error && items.length === 0 ? (
          <EmptyState
            title="Aucun hackathon trouvé"
            description="Modifiez vos filtres ou revenez plus tard."
          />
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          {items.map((hackathon) => (
            <Link
              key={hackathon.id}
              href={`/hackathons/${hackathon.id}`}
              className={`${cardClass} group flex flex-col transition hover:border-cyan-500/60`}
            >
              <div className="flex items-start justify-between gap-4">
                <h2 className="text-xl font-semibold text-white group-hover:text-cyan-300">
                  {hackathon.name}
                </h2>
                <Badge tone={statusTone(hackathon.status)}>
                  {statusLabel(hackathon.status)}
                </Badge>
              </div>
              <p className="mt-3 line-clamp-2 text-sm text-slate-400">
                {hackathon.description}
              </p>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-slate-500">Dates</dt>
                  <dd className="text-slate-200">
                    {formatDate(hackathon.startDate)} →{' '}
                    {formatDate(hackathon.endDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Lieu</dt>
                  <dd className="text-slate-200">
                    {hackathon.location ?? 'En ligne'}
                  </dd>
                </div>
              </dl>
              <div className="mt-5 flex flex-wrap gap-2 text-xs text-slate-400">
                <span className="rounded-full bg-slate-800/80 px-3 py-1">
                  {hackathon._count?.teams ?? 0} équipes
                </span>
                <span className="rounded-full bg-slate-800/80 px-3 py-1">
                  {hackathon._count?.participants ?? 0} participants
                </span>
                <span className="rounded-full bg-slate-800/80 px-3 py-1">
                  {hackathon._count?.challenges ?? 0} challenges
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
