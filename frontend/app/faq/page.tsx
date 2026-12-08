import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHeader, buttonPrimary, cardClass } from '@/components/ui';

export const metadata: Metadata = {
  title: 'FAQ — EsgisHub',
  description:
    'Toutes les réponses sur les hackathons, les équipes, les projets et les récompenses EsgisHub.',
};

const FAQ = [
  {
    question: 'Comment participer aux hackathons ?',
    answer:
      'Créez un compte sur la plateforme, formez ou rejoignez une équipe, puis inscrivez-vous aux événements qui vous intéressent. Les hackathons peuvent être en présentiel ou en ligne.',
  },
  {
    question: 'Quel est le processus de sélection des équipes ?',
    answer:
      'Les équipes sont sélectionnées selon la pertinence du projet proposé, la diversité des compétences et la motivation des participants. Les équipes pluridisciplinaires sont particulièrement encouragées.',
  },
  {
    question: 'Y a-t-il des prérequis techniques ?',
    answer:
      'Les prérequis varient selon les hackathons. Certains sont ouverts aux débutants, d’autres demandent des compétences spécifiques. Chaque événement précise ses prérequis dans sa description.',
  },
  {
    question: 'Comment sont attribués les points et les récompenses ?',
    answer:
      'Les points récompensent la participation, la qualité des projets, les victoires et les contributions à la communauté. Les récompenses peuvent inclure des prix en espèces, du matériel, des stages ou des opportunités professionnelles.',
  },
  {
    question: 'Comment trouver des coéquipiers ?',
    answer:
      'Utilisez la section Équipes de la plateforme, participez aux événements de networking ou rejoignez la communauté pour rencontrer d’autres participants.',
  },
  {
    question: 'Quels types de projets peuvent être réalisés ?',
    answer:
      'Les projets couvrent un large éventail : web, mobile, intelligence artificielle, IoT, blockchain, développement durable, cybersécurité, etc. Chaque hackathon définit ses thèmes et objectifs.',
  },
  {
    question: 'Comment se déroule le mentorat ?',
    answer:
      'Des mentors expérimentés accompagnent les équipes pendant les hackathons sur les aspects techniques, business ou design. Ils peuvent être sollicités via la plateforme ou lors des sessions dédiées.',
  },
  {
    question: 'Quelle est la durée typique d’un hackathon ?',
    answer:
      'La durée varie selon l’événement : généralement 24 à 48 heures, parfois une semaine ou seulement 12 heures selon les objectifs.',
  },
  {
    question: 'Comment sont évalués les projets ?',
    answer:
      'Un jury d’experts évalue l’innovation, la faisabilité technique, l’impact potentiel, la qualité de la présentation et le respect des contraintes du hackathon.',
  },
  {
    question: 'Peut-on participer à distance ?',
    answer:
      'Oui, la plupart des hackathons proposent une participation à distance avec des outils de collaboration en ligne pour le travail d’équipe et les présentations.',
  },
];

export default function FaqPage() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-12">
      <PageHeader
        eyebrow="Aide"
        title="Foire aux questions"
        description="Tout ce qu’il faut savoir sur les hackathons et le fonctionnement de la plateforme."
      />

      <div className="mt-10 space-y-3">
        {FAQ.map((item) => (
          <details
            key={item.question}
            className="group rounded-2xl border border-slate-800 bg-slate-900/60 px-6 py-4"
          >
            <summary className="cursor-pointer list-none text-sm font-semibold text-slate-100 transition group-open:text-cyan-300">
              {item.question}
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              {item.answer}
            </p>
          </details>
        ))}
      </div>

      <section className={`${cardClass} mt-10 text-center`}>
        <h2 className="text-lg font-semibold text-white">
          Vous n’avez pas trouvé votre réponse ?
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Notre équipe est disponible pour toute information complémentaire.
        </p>
        <Link href="/contact" className={`${buttonPrimary} mt-5`}>
          Nous contacter
        </Link>
      </section>
    </main>
  );
}
