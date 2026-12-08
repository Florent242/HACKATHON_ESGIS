'use client';

import { useState } from 'react';
import { AuthGuard } from '@/components/auth-guard';
import {
  Alert,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  buttonGhost,
  buttonPrimary,
  cardClass,
} from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useApi, useMutation } from '@/lib/hooks';
import type { NotificationItem, Paginated } from '@/lib/types';

interface NotificationsResponse extends Paginated<NotificationItem> {
  unreadCount: number;
}

export default function NotificationsPage() {
  return (
    <AuthGuard>
      <NotificationsContent />
    </AuthGuard>
  );
}

function NotificationsContent() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const mutation = useMutation();
  const notifications = useApi<NotificationsResponse>(
    `/api/notifications?limit=100${unreadOnly ? '&unread=true' : ''}`,
  );

  async function markAllRead() {
    const result = await mutation.run(
      () => apiFetch('/api/notifications/read-all', { method: 'POST' }),
      'Toutes les notifications sont lues',
    );
    if (result) notifications.reload();
  }

  async function markRead(notification: NotificationItem) {
    const result = await mutation.run(
      () =>
        apiFetch(`/api/notifications/${notification.id}/read`, {
          method: 'PATCH',
        }),
      'Notification lue',
    );
    if (result) notifications.reload();
  }

  async function remove(notification: NotificationItem) {
    const result = await mutation.run(
      () =>
        apiFetch(`/api/notifications/${notification.id}`, {
          method: 'DELETE',
        }),
      'Notification supprimée',
    );
    if (result !== null) notifications.reload();
  }

  const items = notifications.data?.items ?? [];

  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <PageHeader
        eyebrow="Compte"
        title="Notifications"
        description="Suivez les invitations, validations et événements de vos équipes et projets."
        actions={
          <>
            <button
              type="button"
              onClick={() => setUnreadOnly((value) => !value)}
              className={buttonGhost}
            >
              {unreadOnly ? 'Tout afficher' : 'Non lues uniquement'}
            </button>
            {(notifications.data?.unreadCount ?? 0) > 0 ? (
              <button
                type="button"
                onClick={markAllRead}
                className={buttonPrimary}
                disabled={mutation.pending}
              >
                Tout marquer comme lu
              </button>
            ) : null}
          </>
        }
      />

      {mutation.error ? (
        <div className="mt-6">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
      {mutation.success ? (
        <div className="mt-6">
          <Alert tone="success">{mutation.success}</Alert>
        </div>
      ) : null}

      <div className="mt-8">
        {notifications.loading ? (
          <LoadingState label="Chargement des notifications…" />
        ) : null}
        {notifications.error ? (
          <ErrorState message={notifications.error} />
        ) : null}
        {!notifications.loading && items.length === 0 ? (
          <EmptyState
            title="Aucune notification"
            description={
              unreadOnly
                ? 'Vous avez lu toutes vos notifications.'
                : 'Les événements de vos équipes et projets apparaîtront ici.'
            }
          />
        ) : null}

        <div className="space-y-3">
          {items.map((notification) => (
            <article
              key={notification.id}
              className={`${cardClass} ${
                notification.readStatus
                  ? ''
                  : 'border-cyan-900/80 bg-cyan-950/20'
              }`}
            >
              <p className="text-sm text-slate-200">{notification.message}</p>
              <p className="mt-1 text-xs text-slate-500">
                {formatDateTime(notification.createdAt)}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {!notification.readStatus ? (
                  <button
                    type="button"
                    onClick={() => markRead(notification)}
                    className={buttonGhost}
                    disabled={mutation.pending}
                  >
                    Marquer comme lue
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => remove(notification)}
                  className={buttonGhost}
                  disabled={mutation.pending}
                >
                  Supprimer
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
