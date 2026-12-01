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
    },
  });

  for (const name of TECHNOLOGIES) {
    await prisma.technology.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  console.log(`Admin prêt : ${admin.email}`);
  console.log(`Technologies prêtes : ${TECHNOLOGIES.length}`);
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
