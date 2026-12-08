'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { AuthUser, UserRole } from '@esgishub/contracts';
import { useApi } from '@/lib/hooks';
import { ErrorState, LoadingState } from './ui';

interface MeResponse {
  success: boolean;
  user: AuthUser;
}

export function AuthGuard({
  children,
  roles,
}: {
  children: React.ReactNode;
  roles?: UserRole[];
}) {
  const router = useRouter();
  const { data, error, loading } = useApi<MeResponse>('/api/auth/me');
  const unauthorized = !loading && !data;

  useEffect(() => {
    if (unauthorized) {
      router.replace('/login');
    }
  }, [unauthorized, router]);

  if (loading) {
    return <LoadingState label="Vérification de la session…" />;
  }

  if (!data) {
    return (
      <ErrorState
        message={
          error ?? 'Session expirée. Redirection vers la page de connexion…'
        }
      />
    );
  }

  if (roles && !roles.includes(data.user.role)) {
    return (
      <ErrorState message="Cette page est réservée à un autre rôle. Contactez un administrateur si vous pensez qu'il s'agit d'une erreur." />
    );
  }

  return <>{children}</>;
}
