'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth-guard';
import {
  HackathonForm,
  type HackathonPayload,
} from '@/components/hackathon-form';
import {
  ErrorState,
  LoadingState,
  PageHeader,
  buttonDanger,
  buttonGhost,
} from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import type { Hackathon } from '@/lib/types';

interface HackathonResponse {
  success: boolean;
  hackathon: Hackathon;
}

export function EditHackathonView({ id }: { id: number }) {
  return (
    <AuthGuard roles={['admin', 'organizer']}>
      <EditHackathonContent id={id} />
    </AuthGuard>
  );
}

function EditHackathonContent({ id }: { id: number }) {
  const router = useRouter();
  const query = useApi<HackathonResponse>(`/api/hackathons/${id}`);
  const mutation = useMutation();
  const deletion = useMutation();

  async function submit(payload: HackathonPayload) {
    await mutation.run(
      () =>
        apiFetch(`/api/hackathons/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),
      'Hackathon mis à jour',
    );
    query.reload();
  }

  async function remove() {
    if (
      !window.confirm(
        'Supprimer ce hackathon ? Les équipes, challenges et projets liés seront supprimés.',
      )
    ) {
      return;
    }

    const result = await deletion.run(
      () =>
        apiFetch(`/api/hackathons/${id}`, {
          method: 'DELETE',
        }),
      'Hackathon supprimé',
    );

    if (result !== null) {
      router.push('/hackathons');
      router.refresh();
    }
  }

  if (query.loading) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <LoadingState label="Chargement du hackathon…" />
      </main>
    );
  }

  if (query.error || !query.data) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <ErrorState message={query.error ?? 'Hackathon introuvable'} />
      </main>
    );
  }

  const hackathon = query.data.hackathon;

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <PageHeader
        eyebrow="Organisation"
        title={`Modifier ${hackathon.name}`}
        description="Mettez à jour les informations, les dates et le règlement."
        actions={
          <>
            <Link href={`/hackathons/${id}`} className={buttonGhost}>
              Voir la page
            </Link>
            <button
              type="button"
              onClick={remove}
              className={buttonDanger}
              disabled={deletion.pending}
            >
              {deletion.pending ? 'Suppression…' : 'Supprimer'}
            </button>
          </>
        }
      />

      {deletion.error ? (
        <div className="mt-6">
          <ErrorState message={deletion.error} />
        </div>
      ) : null}

      <div className="mt-8">
        <HackathonForm
          initial={hackathon}
          submitLabel="Enregistrer les modifications"
          pending={mutation.pending}
          error={mutation.error}
          success={mutation.success}
          onSubmit={submit}
        />
      </div>
    </main>
  );
}
