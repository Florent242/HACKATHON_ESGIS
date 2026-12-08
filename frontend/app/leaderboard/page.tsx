'use client';

import { useState } from 'react';
import { useApi } from '@/lib/hooks';
import type {
  Hackathon,
  LeaderboardRow,
  Paginated,
  TopHacker,
} from '@/lib/types';
import {
  Avatar,
  Badge,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  cardClass,
  selectClass,
} from '@/components/ui';

interface TopResponse {
  success: boolean;
  hackers: TopHacker[];
}
interface LeaderboardResponse {
  success: boolean;
  hackathon: { id: number; name: string };
  ranking: LeaderboardRow[];
}

export default function LeaderboardPage() {
  const [hackathonId, setHackathonId] = useState('');
  const top = useApi<TopResponse>('/api/hackers/top?limit=50');
  const hackathons = useApi<Paginated<Hackathon>>('/api/hackathons?limit=100');
  const ranking = useApi<LeaderboardResponse>(
    hackathonId ? `/api/hackathons/${hackathonId}/leaderboard` : null,
  );

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Compétition"
        title="Classement"
        description="Les meilleurs hackers de la plateforme et le classement par hackathon."
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="mb-3 text-lg font-semibold text-white">
            Top hackers (global)
          </h2>
          {top.loading ? <LoadingState label="Chargement…" /> : null}
          {top.error ? <ErrorState message={top.error} /> : null}
          {!top.loading && (top.data?.hackers ?? []).length === 0 ? (
            <EmptyState title="Aucun hacker classé" />
          ) : null}
          <div className="space-y-2">
            {(top.data?.hackers ?? []).map((hacker) => (
              <div
                key={hacker.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/40 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`w-8 text-center text-sm font-bold ${
                      hacker.rank <= 3 ? 'text-cyan-300' : 'text-slate-500'
                    }`}
                  >
                    {hacker.rank}
                  </span>
                  <Avatar user={hacker} size={34} />
                  <div>
                    <p className="text-sm font-medium text-slate-100">
                      {hacker.fullname}
                    </p>
                    <p className="text-xs text-slate-500">
                      @{hacker.username}
                      {hacker.school ? ` · ${hacker.school}` : ''}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-cyan-300">
                    {hacker.points} pts
                  </p>
                  <p className="text-xs text-slate-500">
                    {hacker._count.challengeSolves} résolus
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-white">
              Classement par hackathon
            </h2>
            <select
              className={selectClass}
              value={hackathonId}
              onChange={(event) => setHackathonId(event.target.value)}
            >
              <option value="">Choisir un hackathon…</option>
              {(hackathons.data?.items ?? []).map((hackathon) => (
                <option key={hackathon.id} value={hackathon.id}>
                  {hackathon.name}
                </option>
              ))}
            </select>
          </div>

          {!hackathonId ? (
            <div className={cardClass}>
              <p className="text-sm text-slate-500">
                Sélectionnez un hackathon pour afficher son classement.
              </p>
            </div>
          ) : ranking.loading ? (
            <LoadingState label="Chargement du classement…" />
          ) : ranking.error ? (
            <ErrorState message={ranking.error} />
          ) : (ranking.data?.ranking ?? []).length === 0 ? (
            <EmptyState title="Classement vide" />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-800">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-900/80 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Hacker</th>
                    <th className="px-4 py-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {ranking.data?.ranking.map((row) => (
                    <tr key={row.user.id}>
                      <td className="px-4 py-3 text-slate-400">{row.rank}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar user={row.user} size={30} />
                          <div>
                            <p className="text-sm text-slate-100">
                              {row.user.fullname}
                            </p>
                            <p className="text-xs text-slate-500">
                              {row.solvedChallenges} résolus
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-cyan-300">
                        {row.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <div className="mt-10">
        <Badge tone="border-slate-600/60 bg-slate-800/60 text-slate-400">
          Les points proviennent des flags validés et des soumissions approuvées.
        </Badge>
      </div>
    </main>
  );
}
