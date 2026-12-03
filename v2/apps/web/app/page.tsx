import Link from 'next/link';

const sections = [
  {
    href: '/hackathons',
    title: 'Hackathons',
    description:
      'Découvrez les événements, les phases, les équipes et les classements en temps réel.',
    accent: 'text-cyan-300',
  },
  {
    href: '/challenges',
    title: 'Challenges',
    description:
      'Relevez des défis web, crypto, forensics ou algorithmique et validez vos flags.',
    accent: 'text-emerald-300',
  },
  {
    href: '/projects',
    title: 'Projets',
    description:
      'Déposez vos livrables, suivez les évaluations des juges et la progression de votre équipe.',
    accent: 'text-amber-300',
  },
  {
    href: '/leaderboard',
    title: 'Classement',
    description:
      'Comparez votre score avec les autres hackers, par événement ou au global.',
    accent: 'text-fuchsia-300',
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-16">
      <section className="max-w-3xl">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">
          EsgisHub v2
        </p>
        <h1 className="text-4xl font-bold leading-tight text-white sm:text-6xl">
          La plateforme des hackers,
          <span className="text-cyan-400"> réinventée.</span>
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-slate-300">
          API NestJS, base MySQL via Prisma et frontend Next.js. Composez vos
          équipes, relevez les challenges, exécutez du code et suivez les
          classements.
        </p>

        <div className="mt-10 flex flex-wrap gap-4">
          <Link
            href="/hackathons"
            className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            Explorer les hackathons
          </Link>
          <Link
            href="/register"
            className="rounded-xl border border-slate-700 px-6 py-3 font-semibold text-slate-100 transition hover:border-cyan-400"
          >
            Créer un compte
          </Link>
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="group rounded-2xl border border-slate-800 bg-slate-900/60 p-6 transition hover:border-cyan-500/60 hover:bg-slate-900"
          >
            <h2 className={`text-lg font-semibold ${section.accent}`}>
              {section.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              {section.description}
            </p>
            <span className="mt-5 inline-block text-sm font-semibold text-slate-500 transition group-hover:text-cyan-300">
              Ouvrir →
            </span>
          </Link>
        ))}
      </section>

      <section className="mt-16 grid gap-4 rounded-3xl border border-slate-800 bg-slate-900/40 p-8 sm:grid-cols-3">
        <div>
          <p className="text-3xl font-bold text-white">10</p>
          <p className="mt-1 text-sm text-slate-400">
            langages exécutables (Python, JS, C, Go, Rust…)
          </p>
        </div>
        <div>
          <p className="text-3xl font-bold text-white">Asynchrone</p>
          <p className="mt-1 text-sm text-slate-400">
            exécution de code via file BullMQ et worker isolé
          </p>
        </div>
        <div>
          <p className="text-3xl font-bold text-white">Temps réel</p>
          <p className="mt-1 text-sm text-slate-400">
            classements, phases, ressources et discussions par événement
          </p>
        </div>
      </section>
    </main>
  );
}
