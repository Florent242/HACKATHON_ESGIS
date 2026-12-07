'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import type { AuthUser } from '@esgishub/contracts';
import { apiFetch } from '@/lib/api';
import { useApi, useMutation } from '@/lib/hooks';
import { formatDateTime, statusLabel, statusTone } from '@/lib/format';
import type {
  ChallengeDetail,
  ExecutionLanguages,
  ExecutionResult,
  Submission,
} from '@/lib/types';
import {
  Alert,
  Badge,
  ErrorState,
  LoadingState,
  PageHeader,
  buttonGhost,
  buttonPrimary,
  cardClass,
  inputClass,
  selectClass,
} from '@/components/ui';

interface ChallengeResponse {
  success: boolean;
  challenge: ChallengeDetail;
}
interface MeStateResponse {
  success: boolean;
  submissions: Submission[];
  solved: boolean;
  solvedAt: string | null;
  validatedFlags: { id: number; flag: { id: number; name: string; points: number } }[];
  progress: { lastUpdated: string } | null;
}
interface MeResponse {
  success: boolean;
  user: AuthUser;
}
interface ExecutionEnvelope {
  success: boolean;
  execution: ExecutionResult;
}

const STARTERS: Record<string, string> = {
  python: 'print("Bonjour EsgisHub")\n',
  javascript: 'console.log("Bonjour EsgisHub");\n',
  typescript: 'const message: string = "Bonjour EsgisHub";\nconsole.log(message);\n',
  java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Bonjour EsgisHub");\n  }\n}\n',
  c: '#include <stdio.h>\n\nint main(void) {\n  printf("Bonjour EsgisHub\\n");\n  return 0;\n}\n',
  cpp: '#include <iostream>\n\nint main() {\n  std::cout << "Bonjour EsgisHub\\n";\n  return 0;\n}\n',
  php: '<?php\necho "Bonjour EsgisHub\\n";\n',
  bash: 'echo "Bonjour EsgisHub"\n',
  go: 'package main\n\nimport "fmt"\n\nfunc main() {\n  fmt.Println("Bonjour EsgisHub")\n}\n',
  rust: 'fn main() {\n  println!("Bonjour EsgisHub");\n}\n',
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function ChallengeDetailView({ id }: { id: number }) {
  const challengeQuery = useApi<ChallengeResponse>(`/api/challenges/${id}`);
  const me = useApi<MeResponse>('/api/auth/me');
  const state = useApi<MeStateResponse>(`/api/challenges/${id}/me`);
  const challenge = challengeQuery.data?.challenge;
  const user = me.data?.user;

  if (challengeQuery.loading) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <LoadingState label="Chargement du challenge…" />
      </main>
    );
  }

  if (challengeQuery.error || !challenge) {
    return (
      <main className="mx-auto max-w-5xl px-6 py-12">
        <ErrorState message={challengeQuery.error ?? 'Challenge introuvable'} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <PageHeader
        eyebrow={challenge.hackathon.name}
        title={challenge.title}
        description={challenge.description}
        actions={
          <>
            <Badge tone={statusTone(challenge.difficulty)}>
              {statusLabel(challenge.difficulty)}
            </Badge>
            <Badge tone="border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
              {challenge.points} pts
            </Badge>
            {user && (user.role === 'admin' || user.role === 'organizer') ? (
              <Link href={`/challenges/${id}/edit`} className={buttonGhost}>
                Modifier
              </Link>
            ) : null}
            <Link
              href={`/hackathons/${challenge.hackathon.id}`}
              className={buttonGhost}
            >
              ← Hackathon
            </Link>
          </>
        }
      />

      {state.data?.solved ? (
        <div className="mt-6">
          <Alert tone="success">
            Challenge résolu{state.data.solvedAt
              ? ` le ${formatDateTime(state.data.solvedAt)}`
              : ''}. Bravo !
          </Alert>
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">Énoncé</h2>
            <p className="mt-3 whitespace-pre-line text-sm text-slate-300">
              {challenge.description}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {(challenge.technologies ?? []).map((tech) => (
                <span
                  key={tech.technology.id}
                  className="rounded-full bg-slate-800/80 px-3 py-1 text-xs text-slate-300"
                >
                  {tech.technology.name}
                </span>
              ))}
            </div>
            <dl className="mt-6 grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs uppercase text-slate-500">Type</dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {challenge.type ?? 'général'}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-slate-500">Résolutions</dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {challenge._count?.solves ?? 0}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-slate-500">Soumissions</dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {challenge._count?.submissions ?? 0}
                </dd>
              </div>
            </dl>
          </section>

          {user ? (
            <FlagPanel challengeId={id} onSolved={state.reload} />
          ) : (
            <section className={cardClass}>
              <h2 className="text-lg font-semibold text-white">Valider un flag</h2>
              <p className="mt-2 text-sm text-slate-500">
                <Link href="/login" className="text-cyan-400">
                  Connectez-vous
                </Link>{' '}
                pour soumettre votre réponse.
              </p>
            </section>
          )}

          {user ? (
            <SubmissionPanel challengeId={id} onSubmitted={state.reload} />
          ) : null}

          <CodeRunnerPanel />
        </div>

        <aside className="space-y-6">
          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">Flags</h2>
            {(challenge.flags ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Aucun flag public.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {(challenge.flags ?? []).map((flag) => {
                  const validated = (state.data?.validatedFlags ?? []).some(
                    (item) => item.flag.id === flag.id,
                  );
                  return (
                    <li
                      key={flag.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 px-3 py-2 text-sm"
                    >
                      <span className="text-slate-300">{flag.name}</span>
                      <span
                        className={
                          validated
                            ? 'text-emerald-400'
                            : 'text-slate-500'
                        }
                      >
                        {validated ? '✓ validé' : `${flag.points} pts`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className={cardClass}>
            <h2 className="text-lg font-semibold text-white">
              Mes soumissions
            </h2>
            {state.loading ? (
              <p className="mt-3 text-sm text-slate-500">Chargement…</p>
            ) : (state.data?.submissions ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                Aucune soumission pour l’instant.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {state.data?.submissions.map((submission) => (
                  <li
                    key={submission.id}
                    className="rounded-xl border border-slate-800 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={statusTone(submission.status)}>
                        {statusLabel(submission.status)}
                      </Badge>
                      <span className="text-xs text-slate-500">
                        {formatDateTime(submission.createdAt)}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-3 break-words text-xs text-slate-400">
                      {submission.submissionValue}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-cyan-300">
                      {submission.points} pts
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}

function FlagPanel({
  challengeId,
  onSolved,
}: {
  challengeId: number;
  onSolved: () => void;
}) {
  const mutation = useMutation();
  const [value, setValue] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.run(
      () =>
        apiFetch(`/api/challenges/${challengeId}/flags/validate`, {
          method: 'POST',
          body: JSON.stringify({ value }),
        }),
      'Flag validé, challenge résolu !',
    );
    if (result) {
      setValue('');
      onSolved();
    }
  }

  return (
    <form onSubmit={submit} className={cardClass}>
      <h2 className="text-lg font-semibold text-white">Valider un flag</h2>
      <p className="mt-1 text-sm text-slate-500">
        Format attendu : <code className="text-cyan-300">ESGIS&#123;…&#125;</code>
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <input
          className={`${inputClass} max-w-md flex-1`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="ESGIS{fl4g_d3_c0t0n0u}"
          required
        />
        <button type="submit" disabled={mutation.pending} className={buttonPrimary}>
          {mutation.pending ? 'Validation…' : 'Valider'}
        </button>
      </div>
      {mutation.error ? (
        <div className="mt-3">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
      {mutation.success ? (
        <div className="mt-3">
          <Alert tone="success">{mutation.success}</Alert>
        </div>
      ) : null}
    </form>
  );
}

function SubmissionPanel({
  challengeId,
  onSubmitted,
}: {
  challengeId: number;
  onSubmitted: () => void;
}) {
  const mutation = useMutation();
  const [value, setValue] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await mutation.run(
      () =>
        apiFetch(`/api/challenges/${challengeId}/submissions`, {
          method: 'POST',
          body: JSON.stringify({ submissionValue: value }),
        }),
      'Soumission envoyée, en attente de revue',
    );
    if (result) {
      setValue('');
      onSubmitted();
    }
  }

  return (
    <form onSubmit={submit} className={cardClass}>
      <h2 className="text-lg font-semibold text-white">Soumettre une réponse</h2>
      <p className="mt-1 text-sm text-slate-500">
        Pour les défis sans flag automatique. Un juge ou l’organisateur validera
        votre réponse.
      </p>
      <textarea
        className={`${inputClass} mt-4`}
        rows={5}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Votre réponse, votre code ou l’URL de votre solution…"
        maxLength={50000}
        required
      />
      <button
        type="submit"
        disabled={mutation.pending}
        className={`${buttonPrimary} mt-3`}
      >
        {mutation.pending ? 'Envoi…' : 'Envoyer'}
      </button>
      {mutation.error ? (
        <div className="mt-3">
          <Alert tone="error">{mutation.error}</Alert>
        </div>
      ) : null}
      {mutation.success ? (
        <div className="mt-3">
          <Alert tone="success">{mutation.success}</Alert>
        </div>
      ) : null}
    </form>
  );
}

function CodeRunnerPanel() {
  const languages = useApi<ExecutionLanguages>('/api/execute/languages');
  const [language, setLanguage] = useState('python');
  const [source, setSource] = useState(STARTERS.python);
  const [stdin, setStdin] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExecutionResult | null>(null);

  const provider = languages.data?.provider ?? null;

  function changeLanguage(next: string) {
    setLanguage(next);
    setSource(STARTERS[next] ?? '');
  }

  async function run(event: FormEvent) {
    event.preventDefault();
    setRunning(true);
    setError(null);
    setResult(null);

    try {
      const created = await apiFetch<ExecutionEnvelope>('/api/execute', {
        method: 'POST',
        body: JSON.stringify({ language, sourceCode: source, stdin }),
      });

      let execution = created.execution;
      for (let attempt = 0; attempt < 60; attempt += 1) {
        if (execution.status === 'completed' || execution.status === 'failed') {
          break;
        }
        await sleep(700);
        const next = await apiFetch<ExecutionEnvelope>(
          `/api/execute/${execution.id}`,
        );
        execution = next.execution;
      }
      setResult(execution);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : 'Exécution impossible',
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <section className={cardClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-white">Exécuteur de code</h2>
        {provider ? (
          <Badge tone="border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
            moteur : {provider}
          </Badge>
        ) : (
          <Badge tone="border-amber-500/40 bg-amber-500/10 text-amber-300">
            moteur non configuré
          </Badge>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Testez votre code avant de soumettre. Exécution asynchrone, quota
        quotidien de {languages.data?.dailyQuota ?? 50} exécutions.
      </p>

      <form onSubmit={run} className="mt-4 space-y-3">
        <div className="flex flex-wrap gap-3">
          <select
            value={language}
            onChange={(event) => changeLanguage(event.target.value)}
            className={selectClass}
          >
            {(languages.data?.languages ?? Object.keys(STARTERS)).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <input
            className={`${inputClass} max-w-xs`}
            placeholder="Entrée standard (stdin)"
            value={stdin}
            onChange={(event) => setStdin(event.target.value)}
          />
        </div>
        <textarea
          className={`${inputClass} font-mono text-sm`}
          rows={10}
          value={source}
          onChange={(event) => setSource(event.target.value)}
          spellCheck={false}
        />
        <button
          type="submit"
          disabled={running || !provider}
          className={buttonPrimary}
        >
          {running ? 'Exécution…' : 'Exécuter'}
        </button>
        {!provider ? (
          <p className="text-xs text-amber-300">
            Configurez PISTON_URL ou JUDGE0_URL côté API pour activer
            l’exécution.
          </p>
        ) : null}
      </form>

      {error ? (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      ) : null}

      {result ? (
        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <Badge tone={statusTone(result.status)}>
              {statusLabel(result.status)}
            </Badge>
            {result.exitCode !== null ? (
              <span>code de sortie : {result.exitCode}</span>
            ) : null}
            {result.durationMs !== null ? (
              <span>{result.durationMs} ms</span>
            ) : null}
          </div>
          {result.error ? (
            <p className="mt-3 whitespace-pre-wrap text-sm text-red-300">
              {result.error}
            </p>
          ) : null}
          <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-sm text-slate-200">
            {result.output || '(aucune sortie)'}
          </pre>
        </div>
      ) : null}
    </section>
  );
}
