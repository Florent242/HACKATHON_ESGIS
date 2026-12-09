import { PrismaClient, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const TECHNOLOGIES = [
  'JavaScript',
  'TypeScript',
  'Python',
  'PHP',
  'Java',
  'C++',
  'React',
  'Node.js',
  'Laravel',
  'MySQL',
  'Docker',
  'Cybersécurité',
];

async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL ?? 'admin@esgishub.local';
  const password = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';
  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      role: UserRole.admin,
      status: 'active',
      emailVerifiedAt: new Date(),
    },
    create: {
      username: 'admin',
      fullname: 'Administrateur EsgisHub',
      email,
      password: passwordHash,
      role: UserRole.admin,
      status: 'active',
      specialComp: 'Administration',
      studyLevel: 'N/A',
      number: '00000000',
      emailVerifiedAt: new Date(),
    },
  });

  for (const name of TECHNOLOGIES) {
    await prisma.technology.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  const demoUsers = [
    {
      username: 'organisateur',
      fullname: 'Organisateur EsgisHub',
      email: 'organizer@esgishub.local',
      password: 'Organizer123!',
      role: UserRole.organizer,
      specialComp: 'Organisation',
    },
    {
      username: 'juge',
      fullname: 'Juge EsgisHub',
      email: 'judge@esgishub.local',
      password: 'Judge12345!',
      role: UserRole.judge,
      specialComp: 'Évaluation',
    },
    {
      username: 'testeur',
      fullname: 'Testeur Esgis',
      email: 'testeur@example.com',
      password: 'Test1234!',
      role: UserRole.participant,
      specialComp: 'Développement web',
      school: 'ESGIS',
      studyLevel: 'Licence 3',
    },
  ];

  for (const demo of demoUsers) {
    const hash = await bcrypt.hash(demo.password, 12);
    await prisma.user.upsert({
      where: { email: demo.email },
      update: {
        role: demo.role,
        status: 'active',
        emailVerifiedAt: new Date(),
      },
      create: {
        username: demo.username,
        fullname: demo.fullname,
        email: demo.email,
        password: hash,
        role: demo.role,
        status: 'active',
        specialComp: demo.specialComp,
        school: 'school' in demo ? demo.school : null,
        studyLevel: 'studyLevel' in demo ? demo.studyLevel : null,
        number: '00000000',
        emailVerifiedAt: new Date(),
      },
    });
  }

  console.log(`Admin prêt : ${admin.email}`);
  console.log(`Technologies prêtes : ${TECHNOLOGIES.length}`);
  console.log(
    'Comptes de démonstration : organizer@esgishub.local, judge@esgishub.local, testeur@example.com',
  );
  console.log(
    'Mot de passe admin : défini par ADMIN_PASSWORD dans .env (à changer immédiatement).',
  );
}

main()
  .catch((error) => {
    console.error('Seed échoué :', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
