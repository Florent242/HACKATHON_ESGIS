'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth-guard';
import {
  HackathonForm,
  type HackathonPayload,
} from '@/components/hackathon-form';
import { PageHeader, buttonGhost } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useMutation } from '@/lib/hooks';

export default function NewHackathonPage() {
  return (
    <AuthGuard roles={['admin', 'organizer']}>
      <NewHackathonContent />
    </AuthGuard>
  );
}

function NewHackathonContent() {
  const router = useRouter();
  const mutation = useMutation();

  async function submit(payload: HackathonPayload) {
    const result = await mutation.run(
      () =>
        apiFetch<{ hackathon: { id: number } }>('/api/hackathons', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      'Hackathon créé',
    );

    if (result) {
      router.push(`/hackathons/${result.hackathon.id}`);
      router.refresh();
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <PageHeader
        eyebrow="Organisation"
        title="Nouveau hackathon"
        description="Créez un événement, puis ajoutez ses challenges et ses ressources."
        actions={
          <Link href="/hackathons" className={buttonGhost}>
            Annuler
          </Link>
        }
      />

      <div className="mt-8">
        <HackathonForm
          submitLabel="Créer le hackathon"
          pending={mutation.pending}
          error={mutation.error}
          success={mutation.success}
          onSubmit={submit}
        />
      </div>
    </main>
  );
}
