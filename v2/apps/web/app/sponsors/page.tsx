import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Badge,
  PageHeader,
  buttonPrimary,
  cardClass,
} from '@/components/ui';

export const metadata: Metadata = {
  title: 'Sponsors — EsgisHub',
  description:
    'Les partenaires qui soutiennent l’innovation et les talents tech lors des hackathons EsgisHub.',
};

const SPONSORS = [
  {
    tier: 'Sponsor Platine',
    name: 'TechCorp',
    description: 'Leader mondial des solutions cloud et IA',
    amount: '50 000 000 FCFA',
    advantages: [
      'Logo sur tous les supports',
      'Stand dédié',
      'Membre du jury',
      'Présentation sur scène',
    ],
    tone: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  },
  {
    tier: 'Sponsor Or',
    name: 'InnovTech',
    description: 'Startup innovante en cybersécurité',
    amount: '25 000 000 FCFA',
    advantages: ['Logo sur le site web', 'Stand partagé', 'Mentorat'],
    tone: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  },
  {
    tier: 'Sponsor Argent',
    name: 'DataFlow',
    description: 'Spécialiste en analyse de données',
    amount: '10 000 000 FCFA',
    advantages: [
      'Logo sur le site web',
      'Présentation flash',
      'Goodies personnalisés',
    ],
    tone: 'border-slate-400/40 bg-slate-400/10 text-slate-300',
  },
];

const BENEFITS = [
  {
    title: 'Visibilité premium',
    description: 'Une exposition maximale auprès des talents tech.',
  },
  {
    title: 'Recrutement',
    description: 'Un accès privilégié aux meilleurs profils.',
  },
  {
    title: 'Avantages exclusifs',
    description: 'Un package personnalisé selon vos besoins.',
  },
];

export default function SponsorsPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Partenaires"
        title="Nos sponsors"
        description="Ils nous font confiance et soutiennent l’innovation lors de nos hackathons."
      />

      <section className="mt-10 grid gap-6 md:grid-cols-3">
        {SPONSORS.map((sponsor) => (
          <article key={sponsor.name} className={cardClass}>
            <Badge tone={sponsor.tone}>{sponsor.tier}</Badge>
            <h2 className="mt-4 text-2xl font-bold text-white">
              {sponsor.name}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {sponsor.description}
            </p>
            <p className="mt-4 text-sm font-semibold text-cyan-300">
              {sponsor.amount}
            </p>
            <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Avantages
            </h3>
            <ul className="mt-2 space-y-2 text-sm text-slate-300">
              {sponsor.advantages.map((advantage) => (
                <li key={advantage} className="flex items-start gap-2">
                  <span aria-hidden className="text-emerald-400">
                    ✓
                  </span>
                  {advantage}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>

      <section className="mt-16 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className={cardClass}>
          <h2 className="text-xl font-semibold text-white">Devenez sponsor</h2>
          <p className="mt-2 text-sm text-slate-400">
            Rejoignez-nous dans notre mission de soutenir l’innovation et de
            révéler les talents de demain.
          </p>
          <Link href="/contact" className={`${buttonPrimary} mt-6`}>
            Demander la brochure sponsoring
          </Link>
        </div>

        <div className="grid gap-4">
          {BENEFITS.map((benefit) => (
            <div key={benefit.title} className={cardClass}>
              <h3 className="font-semibold text-white">{benefit.title}</h3>
              <p className="mt-1 text-sm text-slate-400">
                {benefit.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
