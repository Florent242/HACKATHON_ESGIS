import type { Metadata } from 'next';
import Link from 'next/link';
import {
  PageHeader,
  buttonGhost,
  cardClass,
} from '@/components/ui';

export const metadata: Metadata = {
  title: 'Ressources — EsgisHub',
  description:
    'Guides, documentation et parcours d’apprentissage pour progresser en développement et en cybersécurité.',
};

const CATEGORIES = [
  {
    title: 'Guides de développement',
    description:
      'Des guides complets pour le développement web, des bases aux sujets avancés.',
    links: [
      {
        label: 'Fondamentaux React',
        href: 'https://react.dev/learn',
      },
      {
        label: 'Intégration d’API',
        href: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch',
      },
      {
        label: 'Gestion d’état',
        href: 'https://redux.js.org/introduction/getting-started',
      },
      {
        label: 'Stratégies de test',
        href: 'https://www.softwaretestinghelp.com/types-of-software-testing/',
      },
    ],
    action: {
      label: 'Explorer les guides',
      href: 'https://github.com/kamranahmedse/developer-roadmap',
    },
  },
  {
    title: 'Ressources sécurité',
    description:
      'Cybersécurité, tests d’intrusion et bonnes pratiques de développement sécurisé.',
    links: [
      {
        label: 'OWASP Top 10',
        href: 'https://owasp.org/www-project-top-ten/',
      },
      {
        label: 'Tests d’intrusion',
        href: 'https://www.hackthebox.com/blog/what-is-penetration-testing',
      },
      {
        label: 'Outils de sécurité',
        href: 'https://www.kali.org/tools/',
      },
      {
        label: 'Bonnes pratiques',
        href: 'https://www.sans.org/blog/security-best-practices/',
      },
    ],
    action: {
      label: 'Explorer la sécurité',
      href: 'https://www.cybrary.it/catalog/',
    },
  },
  {
    title: 'Documentation',
    description:
      'Documentations officielles et références pour les technologies utilisées.',
    links: [
      {
        label: 'Références API',
        href: 'https://developer.mozilla.org/en-US/docs/Web/API',
      },
      {
        label: 'Guides frameworks',
        href: 'https://react.dev/reference/react',
      },
      {
        label: 'Standards de sécurité',
        href: 'https://www.cisecurity.org/controls/cis-controls-list',
      },
      {
        label: 'Exemples de code',
        href: 'https://github.com/public-apis/public-apis',
      },
    ],
    action: {
      label: 'Explorer la documentation',
      href: 'https://devdocs.io/',
    },
  },
  {
    title: 'Parcours d’apprentissage',
    description:
      'Des parcours structurés selon votre niveau et vos centres d’intérêt.',
    links: [
      {
        label: 'Parcours débutant',
        href: 'https://www.freecodecamp.org/learn/2022/responsive-web-design/',
      },
      {
        label: 'Développement avancé',
        href: 'https://fullstackopen.com/en/',
      },
      {
        label: 'Expert sécurité',
        href: 'https://www.offensive-security.com/pwk-oscp/',
      },
      {
        label: 'Parcours full stack',
        href: 'https://roadmap.sh/full-stack',
      },
    ],
    action: {
      label: 'Explorer les parcours',
      href: 'https://www.codecademy.com/catalog/all',
    },
  },
];

export default function ResourcesPage() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <PageHeader
        eyebrow="Bibliothèque"
        title="Ressources d’apprentissage"
        description="Tout ce qu’il faut pour exceller dans les challenges et les hackathons."
        actions={
          <Link href="/hackathons" className={buttonGhost}>
            Ressources par hackathon
          </Link>
        }
      />

      <section className="mt-10 grid gap-6 md:grid-cols-2">
        {CATEGORIES.map((category) => (
          <article key={category.title} className={cardClass}>
            <h2 className="text-xl font-semibold text-white">
              {category.title}
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {category.description}
            </p>

            <ul className="mt-5 space-y-2">
              {category.links.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-slate-300 underline-offset-4 transition hover:text-cyan-300 hover:underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>

            <a
              href={category.action.href}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex text-sm font-semibold text-cyan-300 hover:text-cyan-200"
            >
              {category.action.label} →
            </a>
          </article>
        ))}
      </section>
    </main>
  );
}
