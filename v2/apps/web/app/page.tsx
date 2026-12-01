import Link from 'next/link';

const features = [
  {
    title: 'Hackathons',
    description:
      'Créez ou rejoignez des équipes, participez aux phases et suivez les résultats.',
  },
  {
    title: 'Challenges',
    description:
      'Défis de développement et de cybersécurité, avec soumissions et classement.',
  },
  {
    title: 'Espace admin',
    description:
      'Gestion des utilisateurs, équipes, projets, ressources et statistiques.',
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6 py-16">
      <p className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">
        EsgisHub v2
      </p>
      <h1 className="max-w-3xl text-4xl font-bold leading-tight text-white sm:text-6xl">
        La plateforme des hackers,
        <span className="text-cyan-400"> réinventée.</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-slate-300">
        Nouvelle base technique : API NestJS, base MySQL via Prisma et frontend
        Next.js. Le PHP reste disponible pendant la migration.
      </p>

      <div className="mt-10 flex flex-wrap gap-4">
        <Link
          href="/login"
          className="rounded-xl bg-cyan-500 px-6 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400"
        >
          Se connecter
        </Link>
        <Link
          href="/dashboard"
          className="rounded-xl border border-slate-700 px-6 py-3 font-semibold text-slate-100 transition hover:border-cyan-400"
        >
          Mon dashboard
        </Link>
        <a
          href="/api/docs"
          className="rounded-xl border border-slate-700 px-6 py-3 font-semibold text-slate-100 transition hover:border-cyan-400"
        >
          API Swagger
        </a>
      </div>

      <section className="mt-16 grid gap-4 sm:grid-cols-3">
        {features.map((feature) => (
          <article
            key={feature.title}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
          >
            <h2 className="text-lg font-semibold text-white">
              {feature.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {feature.description}
            </p>
          </article>
        ))}
      </section>
    </main>
  );
}
