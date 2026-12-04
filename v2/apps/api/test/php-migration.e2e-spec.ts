import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { MySqlContainer, StartedMySqlContainer } from '@testcontainers/mysql';
import { Connection, createConnection } from 'mysql2/promise';
import { migratePhpData } from '../src/migration/php-migration';

jest.setTimeout(240_000);

const PHP_SCHEMA = join(
  __dirname,
  '../../../../backend/database/hackathon_db.sql',
);

async function seedSource(connection: Connection): Promise<void> {
  // Le dump fourni contient deux contraintes obsolètes vers `old_users` /
  // `old_hackathons` : on les rattache aux tables réelles.
  const schema = readFileSync(PHP_SCHEMA, 'utf8')
    .replace(/`old_users`/g, '`users`')
    .replace(/`old_hackathons`/g, '`hackathons`');
  await connection.query(schema);

  const statements = [
    `INSERT INTO users
      (id, username, fullname, school, email, password, special_comp, study_level, number, role, status)
     VALUES
      (9001, 'php_admin', 'Admin PHP', 'ESGIS', 'php-admin@example.com',
       '$2y$10$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu', 'Administration', 'N/A', '00000000', 'admin', 'active'),
      (9002, 'php_hacker', 'Hacker PHP', 'ESGIS', 'php-hacker@example.com',
       '$2y$10$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu', 'Web', 'Licence', '01010101', 'participant', 'active'),
      (9003, 'php_judge', 'Juge PHP', 'ESGIS', 'php-judge@example.com',
       '$2y$10$abcdefghijklmnopqrstuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuu', 'Sécurité', 'Master', '02020202', 'judge', 'active')`,
    `INSERT INTO hackathons
      (id, name, description, start_date, end_date, location, max_teams, max_team_members, rules, created_by, status)
     VALUES
      (9001, 'Hackathon PHP', 'Hackathon historique', '2025-04-01 09:00:00',
       '2025-04-03 18:00:00', 'Cotonou', 12, 4, 'Règlement PHP', 9001, 'active')`,
    `INSERT INTO teams (id, name, hackathon_id, leader_id)
     VALUES (9001, 'Équipe PHP', 9001, 9001)`,
    `INSERT INTO team_members (id, user_id, team_id) VALUES
      (9001, 9001, 9001), (9002, 9002, 9001)`,
    `INSERT INTO hackathon_participants
      (id, user_id, team_id, hackathon_id, participation_status)
     VALUES (9001, 9002, 9001, 9001, 'accepted')`,
    `INSERT INTO challenges
      (id, title, type, points, description, difficulty, hackathon_id, created_by)
     VALUES (9001, 'Challenge PHP', 'web', '150', 'Énoncé', 'hard', 9001, '9001')`,
    `INSERT INTO challenge_submissions
      (id, user_id, challenge_id, submission_value, status, points)
     VALUES (9001, 9002, 9001, 'flag{php}', 'active', 150)`,
    `INSERT INTO challenge_solves (solve_id, user_id, challenge_id)
     VALUES (9001, 9002, 9001)`,
    `INSERT INTO flags (id, challenge_id, name, value, points)
     VALUES (9001, 9001, 'flag principal', 'flag{php}', 150)`,
    `INSERT INTO validated_flags (id, user_id, flag_id) VALUES (9001, 9002, 9001)`,
    `INSERT INTO technologies (id, name) VALUES (9001, 'PHP')`,
    `INSERT INTO challenge_technologies (challenge_id, technology_id) VALUES (9001, 9001)`,
    `INSERT INTO projects
      (id, name, description, status, repository_url, team_id, hackathon_id, challenge_id,
       technologies, score, version, rule_compliance)
     VALUES (9001, 'Projet PHP', 'Projet historique', 'completed',
       'https://github.com/example/php', 9001, 9001, 9001, 'PHP,MySQL', 88, '1.2', 1)`,
    `INSERT INTO evaluations
      (id, project_id, judge_id, score, comments, criteria)
     VALUES (9001, 9001, 9003, 88, 'Bon travail', 'Originalité')`,
    `INSERT INTO notifications (id, user_id, message, read_status)
     VALUES (9001, 9002, 'Bienvenue', 0)`,
    `INSERT INTO activity_logs (id, user_id, action, description, level)
     VALUES (9001, 9001, 'php.import', 'Import PHP', 'info')`,
    `INSERT INTO security_logs (id, user_id, event_type, ip_address, user_agent)
     VALUES (9001, 9001, 'login', '127.0.0.1', 'php-test')`,
    `INSERT INTO messages (id, auteur_id, hackathon_id, message)
     VALUES (9001, 9002, 9001, 'Bonjour la v2')`,
    `INSERT INTO user_progress (id, user_id, challenge_id, status, progress_data)
     VALUES (9001, 9002, 9001, 'ongoing', '{"steps":[1,2]}')`,
    `INSERT INTO top_hackers (ranking, user_id, username, points)
     VALUES (1, 9002, 'php_hacker', 150)`,
    `INSERT INTO user_tokens (id, user_id, token, refresh_token, type, expires_at)
     VALUES (9001, 9002, 'php-token', 'php-refresh', 'authentication',
       '2099-01-01 00:00:00')`,
  ];

  for (const statement of statements) {
    await connection.query(statement);
  }
}

describe('Migration des données PHP vers v2', () => {
  let source: StartedMySqlContainer;
  let connection: Connection;
  let prisma: PrismaClient;

  beforeAll(async () => {
    source = await new MySqlContainer('mysql:8.4')
      .withDatabase('hackathon_db')
      .withUsername('php')
      .withUserPassword('php')
      .withRootPassword('root')
      .withStartupTimeout(180_000)
      .start();

    connection = await createConnection({
      host: source.getHost(),
      port: source.getPort(),
      user: 'php',
      password: 'php',
      database: 'hackathon_db',
      multipleStatements: true,
      dateStrings: true,
      allowPublicKeyRetrieval: true,
    });
    await seedSource(connection);

    prisma = new PrismaClient();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
    await connection?.end();
    await source?.stop();
  });

  it('valide la migration à blanc sans écrire', async () => {
    const report = await migratePhpData({
      sourceUrl: connectionUrl(source),
      prisma,
      dryRun: true,
    });

    expect(report.dryRun).toBe(true);
    expect(report.tables.users).toMatchObject({ read: 3, inserted: 3 });
    expect(
      await prisma.user.count({ where: { id: { gte: 9000 } } }),
    ).toBe(0);
  });

  it('importe les données et convertit les types PHP', async () => {
    const report = await migratePhpData({
      sourceUrl: connectionUrl(source),
      prisma,
    });

    expect(report.tables.users).toMatchObject({ read: 3, inserted: 3 });
    expect(report.tables.projects).toMatchObject({ read: 1, inserted: 1 });

    const hacker = await prisma.user.findUniqueOrThrow({
      where: { id: 9002 },
    });
    expect(hacker).toMatchObject({
      username: 'php_hacker',
      role: 'participant',
      specialComp: 'Web',
      studyLevel: 'Licence',
      number: '01010101',
    });
    expect(hacker.password.startsWith('$2y$')).toBe(true);

    const challenge = await prisma.challenge.findUniqueOrThrow({
      where: { id: 9001 },
      include: { flags: true, technologies: true },
    });
    expect(challenge.points).toBe(150);
    expect(challenge.difficulty).toBe('hard');
    expect(challenge.createdById).toBe(9001);
    expect(challenge.flags).toHaveLength(1);
    expect(challenge.technologies).toHaveLength(1);

    const team = await prisma.team.findUniqueOrThrow({
      where: { id: 9001 },
    });
    expect(team.invitationCode).toMatch(
      /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/,
    );

    const project = await prisma.project.findUniqueOrThrow({
      where: { id: 9001 },
    });
    expect(project).toMatchObject({
      status: 'completed',
      score: 88,
      version: '1.2',
      ruleCompliance: true,
    });

    const progress = await prisma.userProgress.findUniqueOrThrow({
      where: { id: 9001 },
    });
    expect(progress.progressData).toEqual({ steps: [1, 2] });

    const evaluation = await prisma.evaluation.findUniqueOrThrow({
      where: { id: 9001 },
    });
    expect(evaluation).toMatchObject({ score: 88, judgeId: 9003 });

    const topHacker = await prisma.topHacker.findUniqueOrThrow({
      where: { ranking: 1 },
    });
    expect(topHacker).toMatchObject({ userId: 9002, points: 150 });
  });

  it('annule aussi un reset en dry-run sans vider la base', async () => {
    const before = await prisma.user.count();
    const report = await migratePhpData({
      sourceUrl: connectionUrl(source),
      prisma,
      dryRun: true,
      reset: true,
    });

    expect(report.dryRun).toBe(true);
    expect(report.tables.users).toMatchObject({ read: 3, inserted: 3 });
    expect(await prisma.user.count()).toBe(before);
    expect(
      await prisma.user.count({ where: { id: { gte: 9000 } } }),
    ).toBe(3);
  });

  it('est idempotente : une seconde exécution n’insère rien', async () => {
    const report = await migratePhpData({
      sourceUrl: connectionUrl(source),
      prisma,
    });

    expect(
      Object.values(report.tables).every((table) => table.inserted === 0),
    ).toBe(true);
    expect(
      Object.values(report.tables).every(
        (table) => table.skipped === table.read,
      ),
    ).toBe(true);
  });
});

function connectionUrl(container: StartedMySqlContainer): string {
  return `mysql://php:php@${container.getHost()}:${container.getPort()}/hackathon_db`;
}
