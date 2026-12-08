'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth-guard';
import {
  ChallengeForm,
  type ChallengePayload,
} from '@/components/challenge-form';
import {
  ErrorState,
  LoadingState,
  PageHeader,
  buttonGhost,
} from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import type { Hackathon, Paginated } from '@/lib/types';

export function NewChallengeView({
  initialHackathonId,
}: {
  initialHackathonId?: number;
}) {
  return (
    <AuthGuard roles={['admin', 'organizer']}>
      <NewChallengeContent initialHackathonId={initialHackathonId} />
    </AuthGuard>
  );
}

function NewChallengeContent({
  initialHackathonId,
}: {
  initialHackathonId?: number;
}) {
  const router = useRouter();
  const mutation = useMutation();
  const hackathons = useApi<Paginated<Hackathon>>(
    '/api/hackathons?limit=100',
  );

  async function submit(payload: ChallengePayload) {
    const result = await mutation.run(
      () =>
        apiFetch<{ challenge: { id: number } }>('/api/challenges', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      'Challenge créé',
    );

    if (result) {
      router.push(`/challenges/${result.challenge.id}`);
      router.refresh();
    }
  }

  if (hackathons.loading) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <LoadingState label="Chargement des hackathons…" />
      </main>
    );
  }

  if (hackathons.error) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <ErrorState message={hackathons.error} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <PageHeader
        eyebrow="Organisation"
        title="Nouveau challenge"
        description="Rattachez le challenge à un hackathon, puis ajoutez ses flags."
        actions={
          <Link href="/challenges" className={buttonGhost}>
            Annuler
          </Link>
        }
      />

      <div className="mt-8">
        <ChallengeForm
          hackathons={hackathons.data?.items ?? []}
          initialHackathonId={initialHackathonId}
          submitLabel="Créer le challenge"
          pending={mutation.pending}
          error={mutation.error}
          success={mutation.success}
          onSubmit={submit}
        />
      </div>
    </main>
  );
}
