export function formatDate(value: string | Date | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) {
    return '—';
  }
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} o`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: 'Brouillon',
    active: 'Actif',
    completed: 'Terminé',
    archived: 'Archivé',
    inactive: 'Inactif',
    ongoing: 'En cours',
    submitted: 'Soumis',
    validated: 'Validé',
    rejected: 'Rejeté',
    pending: 'En attente',
    queued: 'En file',
    running: 'En cours',
    failed: 'Échec',
    easy: 'Facile',
    medium: 'Moyen',
    hard: 'Difficile',
    insane: 'Extrême',
    admin: 'Administrateur',
    organizer: 'Organisateur',
    participant: 'Participant',
    judge: 'Juge',
  };
  return labels[status] ?? status;
}

export function statusTone(status: string): string {
  switch (status) {
    case 'active':
    case 'validated':
    case 'completed':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300';
    case 'ongoing':
    case 'running':
    case 'submitted':
    case 'queued':
    case 'pending':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-300';
    case 'rejected':
    case 'failed':
    case 'inactive':
    case 'archived':
      return 'border-red-500/40 bg-red-500/10 text-red-300';
    case 'draft':
      return 'border-slate-500/40 bg-slate-500/10 text-slate-300';
    case 'easy':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300';
    case 'medium':
      return 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300';
    case 'hard':
      return 'border-orange-500/40 bg-orange-500/10 text-orange-300';
    case 'insane':
      return 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-300';
    default:
      return 'border-slate-600/60 bg-slate-800/60 text-slate-300';
  }
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function shortId(id: number): string {
  return `#${String(id).padStart(3, '0')}`;
}
