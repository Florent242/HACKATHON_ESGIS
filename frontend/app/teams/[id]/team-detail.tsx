'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import type { AuthUser } from '@esgishub/contracts';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import { formatDate, formatDateTime } from '@/lib/format';
import type { Team, TeamRequest } from '@/lib/types';
import {
  Alert,
  Avatar,
  Badge,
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

interface TeamResponse {
  success: boolean;
  team: Team;
}
interface MeResponse {
  success: boolean;
  user: AuthUser;
}
interface CodeResponse {
  success: boolean;
  team: { id: number; invitationCode?: string };
}
interface RequestsResponse {
  success: boolean;
  requests: TeamRequest[];
}

export function TeamDetailView({ id }: { id: number }) {
  const router = useRouter();
  const teamQuery = useApi<TeamResponse>(`/api/teams/${id}`);
  const me = useApi<MeResponse>('/api/auth/me');
  const team = teamQuery.data?.team;
  const user = me.data?.user;

  const canManage = Boolean(
    team &&
      user &&
      (user.role === 'admin' || user.id === team.leaderId),
  );
  const isMember = Boolean(
    team && user && team.members.some((member) => member.userId === user.id),
  );

  const code = useApi<CodeResponse>(
    canManage ? `/api/teams/${id}/invitation-code` : null,
  );
  const requests = useApi<RequestsResponse>(
    canManage ? `/api/teams/${id}/requests` : null,
  );

  const action = useMutation();
  const [copied, setCopied] = useState(false);
  const [memberIdentifier, setMemberIdentifier] = useState('');
  const [leaderId, setLeaderId] = useState('');

  if (teamQuery.loading) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <LoadingState label="Chargement de l’équipe…" />
      </main>
    );
  }

  if (teamQuery.error || !team) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <ErrorState message={teamQuery.error ?? 'Équipe introuvable'} />
      </main>
    );
  }

  const invitationCode = code.data?.team.invitationCode;

  async function copyCode() {
    if (!invitationCode) return;
    await navigator.clipboard.writeText(invitationCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function regenerate() {
    const result = await action.run(
      () =>
        apiFetch(`/api/teams/${id}/invitation-code/regenerate`, {
          method: 'POST',
        }),
      'Code régénéré',
    );
    if (result) code.reload();
  }

  async function addMember(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(
      () =>
        apiFetch(`/api/teams/${id}/members`, {
          method: 'POST',
          body: JSON.stringify({ identifier: memberIdentifier }),
        }),
      'Membre ajouté',
    );
    if (result) {
      setMemberIdentifier('');
      teamQuery.reload();
    }
  }

  async function removeMember(userId: number) {
    const result = await action.run(
      () =>
        apiFetch(`/api/teams/${id}/members/${userId}`, { method: 'DELETE' }),
      'Membre retiré',
    );
    if (result) teamQuery.reload();
  }

  async function changeLeader(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(
      () =>
        apiFetch(`/api/teams/${id}/leader`, {
          method: 'PATCH',
          body: JSON.stringify({ userId: Number(leaderId) }),
        }),
      'Leader transféré',
    );
    if (result) {
      setLeaderId('');
      teamQuery.reload();
    }
  }

  async function decide(userId: number, accept: boolean) {
    const result = await action.run(
      () =>
        apiFetch(`/api/teams/${id}/requests/${userId}/${accept ? 'accept' : 'reject'}`, {
          method: 'POST',
        }),
      accept ? 'Demande acceptée' : 'Demande refusée',
    );
    if (result) {
      teamQuery.reload();
      requests.reload();
    }
  }

  async function leave() {
    const result = await action.run(
      () => apiFetch(`/api/teams/${id}/leave`, { method: 'POST' }),
      'Vous avez quitté l’équipe',
    );
    if (result) router.push('/teams');
  }

  async function removeTeam() {
    if (!confirm('Supprimer définitivement cette équipe ?')) return;
    const result = await action.run(
      () => apiFetch(`/api/teams/${id}`, { method: 'DELETE' }),
      'Équipe supprimée',
    );
    if (result) router.push('/teams');
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <PageHeader
        eyebrow="Équipe"
        title={team.name}
        description={`${team.hackathon.name} · leader ${team.leader.fullname}`}
        actions={
          <>
            <Link href={`/hackathons/${team.hackathonId}`} className={buttonGhost}>
              ← Hackathon
            </Link>
            {isMember && !canManage ? (
              <button type="button" onClick={leave} className={buttonDanger}>
                Quitter l’équipe
              </button>
            ) : null}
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
        <section className={`${cardClass} lg:col-span-2`}>
          <h2 className="text-lg font-semibold text-white">
            Membres ({team.members.length}/{team.hackathon.maxTeamMembers})
          </h2>
          <ul className="mt-4 divide-y divide-slate-800">
            {team.members.map((member) => (
              <li
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex items-center gap-3">
                  <Avatar user={member.user} size={36} />
                  <div>
                    <p className="text-sm font-medium text-slate-100">
                      {member.user.fullname}
                      {member.userId === team.leaderId ? (
                        <span className="ml-2">
                          <Badge tone="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
                            Leader
                          </Badge>
                        </span>
                      ) : null}
                    </p>
                    <p className="text-xs text-slate-500">
                      @{member.user.username}
                      {member.user.school ? ` · ${member.user.school}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-600">
                    depuis {formatDate(member.joinedAt)}
                  </span>
                  {canManage && member.userId !== team.leaderId ? (
                    <button
                      type="button"
                      onClick={() => removeMember(member.userId)}
                      className="text-xs font-semibold text-red-400 hover:text-red-300"
                    >
                      Retirer
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/projects?teamId=${team.id}`}
              className={buttonGhost}
            >
              Projets de l’équipe
            </Link>
          </div>
        </section>

        <aside className="space-y-6">
          {canManage ? (
            <section className={cardClass}>
              <h2 className="text-lg font-semibold text-white">
                Code d’invitation
              </h2>
              <p className="mt-2 break-all rounded-xl border border-dashed border-slate-700 bg-slate-950 px-4 py-3 font-mono text-lg tracking-wider text-cyan-300">
                {invitationCode ?? '…'}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={copyCode} className={buttonGhost}>
                  {copied ? 'Copié !' : 'Copier'}
                </button>
                <button
                  type="button"
                  onClick={regenerate}
                  className={buttonGhost}
                >
                  Régénérer
                </button>
              </div>
            </section>
          ) : null}

          {canManage ? (
            <form onSubmit={addMember} className={cardClass}>
              <h2 className="text-lg font-semibold text-white">
                Ajouter un membre
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Par email ou nom d’utilisateur.
              </p>
              <input
                className={`${inputClass} mt-3`}
                value={memberIdentifier}
                onChange={(event) => setMemberIdentifier(event.target.value)}
                placeholder="jean.dupont@example.com"
                required
              />
              <button
                type="submit"
                className={`${buttonPrimary} mt-3 w-full`}
                disabled={action.pending}
              >
                Ajouter
              </button>
            </form>
          ) : null}

          {canManage ? (
            <form onSubmit={changeLeader} className={cardClass}>
              <h2 className="text-lg font-semibold text-white">
                Transférer le leadership
              </h2>
              <select
                className={`${selectClass} mt-3 w-full`}
                value={leaderId}
                onChange={(event) => setLeaderId(event.target.value)}
                required
              >
                <option value="">Choisir un membre…</option>
                {team.members
                  .filter((member) => member.userId !== team.leaderId)
                  .map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {member.user.fullname}
                    </option>
                  ))}
              </select>
              <button
                type="submit"
                className={`${buttonGhost} mt-3 w-full`}
                disabled={action.pending}
              >
                Transférer
              </button>
            </form>
          ) : null}
        </aside>
      </div>

      {canManage ? (
        <section className={`${cardClass} mt-6`}>
          <h2 className="text-lg font-semibold text-white">
            Demandes d’adhésion
          </h2>
          {requests.loading ? (
            <p className="mt-3 text-sm text-slate-500">Chargement…</p>
          ) : (requests.data?.requests ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Aucune demande en attente.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-800">
              {requests.data?.requests.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Avatar user={request.user} size={34} />
                    <div>
                      <p className="text-sm font-medium text-slate-100">
                        {request.user.fullname}
                      </p>
                      <p className="text-xs text-slate-500">
                        @{request.user.username} ·{' '}
                        {formatDateTime(request.joinedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => decide(request.userId, true)}
                      className={buttonPrimary}
                    >
                      Accepter
                    </button>
                    <button
                      type="button"
                      onClick={() => decide(request.userId, false)}
                      className={buttonDanger}
                    >
                      Refuser
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {canManage ? (
        <section className="mt-6">
          <button type="button" onClick={removeTeam} className={buttonDanger}>
            Supprimer l’équipe
          </button>
        </section>
      ) : null}
    </main>
  );
}
