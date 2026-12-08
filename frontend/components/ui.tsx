import Link from 'next/link';
import type { ReactNode } from 'react';
import { apiUrl } from '@/lib/api';
import { initials } from '@/lib/format';

export const cardClass =
  'rounded-2xl border border-slate-800 bg-slate-900/60 p-6';

export const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-400';

export const selectClass =
  'rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 outline-none transition focus:border-cyan-400';

export const textareaClass =
  'w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-400';

export const buttonPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60';

export const buttonGhost =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-cyan-400 hover:text-white disabled:cursor-not-allowed disabled:opacity-60';

export const buttonDanger =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-red-900 px-5 py-2.5 text-sm font-semibold text-red-300 transition hover:border-red-500 hover:text-red-200 disabled:cursor-not-allowed disabled:opacity-60';

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6">
      <div>
        {eyebrow ? (
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-3 text-4xl font-bold text-white">{title}</h1>
        {description ? (
          <p className="mt-3 max-w-2xl text-slate-400">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </header>
  );
}

export function Badge({
  children,
  tone = 'border-slate-600/60 bg-slate-800/60 text-slate-300',
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tone}`}
    >
      {children}
    </span>
  );
}

export function Avatar({
  user,
  size = 40,
}: {
  user: { fullname: string; profilePicture?: string | null };
  size?: number;
}) {
  return user.profilePicture ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={apiUrl(user.profilePicture)}
      alt={user.fullname}
      width={size}
      height={size}
      className="rounded-full border border-slate-700 object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="inline-flex items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-xs font-bold text-cyan-300"
      style={{ width: size, height: size }}
    >
      {initials(user.fullname)}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className={cardClass}>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-bold text-white">{value}</p>
      {hint ? <p className="mt-1 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-800 p-10 text-center">
      <p className="text-lg font-semibold text-slate-200">{title}</p>
      {description ? (
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-red-900 bg-red-950/40 p-6 text-sm text-red-200">
      {message}
    </div>
  );
}

export function LoadingState({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-sm text-slate-400">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-cyan-400" />
      {label}
    </div>
  );
}

export function Alert({
  tone,
  children,
}: {
  tone: 'error' | 'success' | 'info';
  children: ReactNode;
}) {
  const classes = {
    error: 'border-red-900 bg-red-950/60 text-red-200',
    success: 'border-emerald-900 bg-emerald-950/50 text-emerald-200',
    info: 'border-cyan-900 bg-cyan-950/40 text-cyan-200',
  }[tone];

  return (
    <p className={`rounded-xl border px-4 py-3 text-sm ${classes}`}>
      {children}
    </p>
  );
}

export function TabNav({
  items,
}: {
  items: { href: string; label: string; active: boolean }[];
}) {
  return (
    <nav className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            item.active
              ? 'bg-cyan-500/15 text-cyan-300'
              : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
          }`}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
      <div
        className="h-full rounded-full bg-cyan-400 transition-all"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
