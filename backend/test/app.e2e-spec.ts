import { INestApplication } from '@nestjs/common';
import { TokenType, UserRole, UserStatus } from '@prisma/client';
import { createHash, randomBytes } from 'node:crypto';
import request from 'supertest';
import { ExecutionService } from '../src/execution/execution.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './utils/create-app';

const PASSWORD = 'Password123';

interface RegisteredUser {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  cookies: string[];
}

function getCookies(response: request.Response): string[] {
  const header = response.headers['set-cookie'] as unknown as
    | string[]
    | string
    | undefined;

  if (!header) {
    return [];
  }

  return Array.isArray(header) ? header : [header];
}

describe('EsgisHub API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let server: ReturnType<INestApplication['getHttpServer']>;

  const stamp = Date.now();
  const users: Record<string, RegisteredUser> = {};

  let hackathonId = 0;
  let challengeId = 0;
  let flagId = 0;
  let teamId = 0;
  let invitationCode = '';
  let projectId = 0;

  async function register(
    key: string,
    role: UserRole = UserRole.participant,
  ): Promise<RegisteredUser> {
    const username = `${key}_${stamp}`;
    const email = `${username}@example.com`;

    const response = await request(server)
      .post('/api/auth/register')
      .send({
        username,
        fullname: `Utilisateur ${key}`,
        email,
        password: PASSWORD,
        school: 'ESGIS',
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.user.email).toBe(email);
    expect(response.body.requiresEmailVerification).toBe(true);

    // Le compte de test est marqué vérifié, puis connecté explicitement :
    // l'inscription ne pose plus de cookies tant que l'email n'est pas validé.
    await prisma.user.update({
      where: { id: response.body.user.id },
      data: {
        emailVerifiedAt: new Date(),
        ...(role !== UserRole.participant ? { role } : {}),
      },
    });

    const login = await request(server)
      .post('/api/auth/login')
      .send({ identifier: email, password: PASSWORD });

    expect(login.status).toBe(200);

    const created: RegisteredUser = {
      id: response.body.user.id,
      username,
      email,
      role,
      cookies: getCookies(login),
    };

    users[key] = created;
    return created;
  }

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Authentification et sessions', () => {
    it('bloque la connexion tant que l’email n’est pas vérifié', async () => {
      const username = `unverified_${stamp}`;
      const email = `${username}@example.com`;

      const registered = await request(server)
        .post('/api/auth/register')
        .send({
          username,
          fullname: 'Compte non vérifié',
          email,
          password: PASSWORD,
        });

      expect(registered.status).toBe(201);
      expect(registered.headers['set-cookie']).toBeUndefined();
      expect(registered.body.requiresEmailVerification).toBe(true);
      expect(registered.body.user.emailVerified).toBe(false);

      const blocked = await request(server)
        .post('/api/auth/login')
        .send({ identifier: email, password: PASSWORD });

      expect(blocked.status).toBe(403);

      const user = await prisma.user.findFirstOrThrow({ where: { email } });
      expect(user.emailVerifiedAt).toBeNull();

      const activeTokens = () =>
        prisma.userToken.count({
          where: {
            userId: user.id,
            type: TokenType.email_verification,
            revoked: false,
          },
        });

      expect(await activeTokens()).toBe(1);

      const resent = await request(server)
        .post('/api/auth/resend-verification')
        .send({ email });

      expect(resent.status).toBe(200);
      expect(resent.body.success).toBe(true);
      expect(await activeTokens()).toBe(1);

      // Simule le clic sur le lien reçu par email.
      await prisma.userToken.deleteMany({
        where: { userId: user.id, type: TokenType.email_verification },
      });
      const token = randomBytes(32).toString('base64url');
      await prisma.userToken.create({
        data: {
          userId: user.id,
          token: createHash('sha256').update(token).digest('hex'),
          type: TokenType.email_verification,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      const verified = await request(server)
        .post('/api/auth/verify-email')
        .send({ token });

      expect(verified.status).toBe(200);

      const after = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      expect(after.emailVerifiedAt).not.toBeNull();

      // Un lien à usage unique ne peut pas être rejoué.
      const replayed = await request(server)
        .post('/api/auth/verify-email')
        .send({ token });
      expect(replayed.status).toBe(401);

      const login = await request(server)
        .post('/api/auth/login')
        .send({ identifier: email, password: PASSWORD });

      expect(login.status).toBe(200);
      expect(login.body.user.emailVerified).toBe(true);
      expect(getCookies(login).length).toBeGreaterThan(0);
    });

    it('inscrit un utilisateur, ouvre une session et expose /auth/me', async () => {
      const organizer = await register('organizer', UserRole.organizer);
      expect(organizer.cookies.length).toBeGreaterThan(0);

      const me = await request(server)
        .get('/api/auth/me')
        .set('Cookie', organizer.cookies);

      expect(me.status).toBe(200);
      expect(me.body.user.role).toBe(UserRole.organizer);
      expect(me.body.user).not.toHaveProperty('password');
    });

    it('refuse un doublon email et un mauvais mot de passe', async () => {
      const duplicate = await request(server)
        .post('/api/auth/register')
        .send({
          username: `duplicate_${stamp}`,
          fullname: 'Doublon',
          email: users.organizer.email,
          password: PASSWORD,
        });
      expect(duplicate.status).toBe(409);

      const login = await request(server)
        .post('/api/auth/login')
        .send({ identifier: users.organizer.email, password: 'WrongPass123' });
      expect(login.status).toBe(401);
    });

    it('renouvelle les tokens puis les révoque à la déconnexion', async () => {
      const session = await register('session');

      const refreshed = await request(server)
        .post('/api/auth/refresh')
        .set('Cookie', session.cookies);
      expect(refreshed.status).toBe(200);
      expect(refreshed.body.success).toBe(true);

      const refreshedCookies = getCookies(refreshed);
      expect(refreshedCookies.length).toBeGreaterThan(0);

      const logout = await request(server)
        .post('/api/auth/logout')
        .set('Cookie', refreshedCookies);
      expect(logout.status).toBe(204);

      const afterLogout = await request(server)
        .post('/api/auth/refresh')
        .set('Cookie', refreshedCookies);
      expect(afterLogout.status).toBe(401);
    });

    it('valide les entrées (mot de passe faible) et protège les routes', async () => {
      const weak = await request(server)
        .post('/api/auth/register')
        .send({
          username: `weak_${stamp}`,
          fullname: 'Mot de passe faible',
          email: `weak_${stamp}@example.com`,
          password: 'abc',
        });

      expect(weak.status).toBe(400);
      expect(weak.body.details).toBeDefined();

      const unauthorized = await request(server).post('/api/hackathons').send({});
      expect(unauthorized.status).toBe(401);
    });
  });

  describe('Hackathons, équipes, challenges et projets', () => {
    it('crée un hackathon et le retrouve dans la liste publique', async () => {
      const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const endDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const created = await request(server)
        .post('/api/hackathons')
        .set('Cookie', users.organizer.cookies)
        .send({
          name: `Hackathon E2E ${stamp}`,
          description: 'Hackathon créé par la suite de tests automatisés.',
          startDate,
          endDate,
          location: 'Cotonou',
          maxTeams: 20,
          maxTeamMembers: 4,
          rules: 'Un projet par équipe, code original obligatoire.',
          prizes: '1er : 500 000 FCFA',
        });

      expect(created.status).toBe(201);
      expect(created.body.hackathon.id).toBeGreaterThan(0);
      hackathonId = created.body.hackathon.id;

      const list = await request(server).get('/api/hackathons?limit=50');
      expect(list.status).toBe(200);
      expect(
        list.body.items.some(
          (item: { id: number }) => item.id === hackathonId,
        ),
      ).toBe(true);

      const detail = await request(server).get(`/api/hackathons/${hackathonId}`);
      expect(detail.status).toBe(200);
      expect(detail.body.hackathon.name).toContain('Hackathon E2E');
    });

    it('crée une équipe, récupère le code et fait adhérer un second membre', async () => {
      await register('participant');
      await register('teammate');

      const created = await request(server)
        .post('/api/teams')
        .set('Cookie', users.participant.cookies)
        .send({ name: `Team E2E ${stamp}`, hackathonId });

      expect(created.status).toBe(201);
      teamId = created.body.team.id;
      expect(created.body.team.leaderId).toBe(users.participant.id);

      const code = await request(server)
        .get(`/api/teams/${teamId}/invitation-code`)
        .set('Cookie', users.participant.cookies);

      expect(code.status).toBe(200);
      invitationCode = code.body.team.invitationCode;
      expect(invitationCode).toMatch(/^[A-Z0-9-]{6,}$/);

      const joined = await request(server)
        .post('/api/teams/join')
        .set('Cookie', users.teammate.cookies)
        .send({ code: invitationCode });

      expect(joined.status).toBe(201);
      expect(joined.body.team.id).toBe(teamId);

      const detail = await request(server)
        .get(`/api/teams/${teamId}`)
        .set('Cookie', users.participant.cookies);

      expect(detail.status).toBe(200);
      expect(detail.body.team.members).toHaveLength(2);
    });

    it('crée un challenge, un flag, le valide et met à jour le classement', async () => {
      const challenge = await request(server)
        .post('/api/challenges')
        .set('Cookie', users.organizer.cookies)
        .send({
          title: `Challenge E2E ${stamp}`,
          description: 'Retrouvez le flag caché dans la plateforme.',
          points: 100,
          difficulty: 'easy',
          type: 'web',
          hackathonId,
          technologies: ['NestJS', 'MySQL'],
        });

      expect(challenge.status).toBe(201);
      challengeId = challenge.body.challenge.id;

      const flag = await request(server)
        .post(`/api/challenges/${challengeId}/flags`)
        .set('Cookie', users.organizer.cookies)
        .send({
          name: 'Flag E2E',
          value: `ESGIS{e2e_${stamp}}`,
          points: 40,
        });

      expect(flag.status).toBe(201);
      flagId = flag.body.flag.id;

      const validated = await request(server)
        .post(`/api/challenges/${challengeId}/flags/validate`)
        .set('Cookie', users.participant.cookies)
        .send({ value: `ESGIS{e2e_${stamp}}` });

      expect([200, 201]).toContain(validated.status);
      expect(validated.body.success).toBe(true);

      const duplicate = await request(server)
        .post(`/api/challenges/${challengeId}/flags/validate`)
        .set('Cookie', users.participant.cookies)
        .send({ value: `ESGIS{e2e_${stamp}}` });
      expect(duplicate.status).toBe(409);

      const leaderboard = await request(server).get(
        `/api/hackathons/${hackathonId}/leaderboard`,
      );

      expect(leaderboard.status).toBe(200);
      const row = leaderboard.body.ranking.find(
        (entry: { user: { id: number } }) =>
          entry.user.id === users.participant.id,
      );
      expect(row).toBeDefined();
      expect(row.points).toBeGreaterThanOrEqual(100);
      expect(row.solvedChallenges).toBeGreaterThanOrEqual(1);

      expect(flagId).toBeGreaterThan(0);
    });

    it('supprime un flag de challenge', async () => {
      const created = await request(server)
        .post(`/api/challenges/${challengeId}/flags`)
        .set('Cookie', users.organizer.cookies)
        .send({
          name: 'Flag temporaire',
          value: `ESGIS{tmp_${stamp}}`,
          points: 5,
        });

      expect(created.status).toBe(201);
      const temporaryFlagId = created.body.flag.id;

      const deleted = await request(server)
        .delete(`/api/challenges/${challengeId}/flags/${temporaryFlagId}`)
        .set('Cookie', users.organizer.cookies);

      expect(deleted.status).toBe(204);

      const list = await request(server)
        .get(`/api/challenges/${challengeId}/flags`)
        .set('Cookie', users.organizer.cookies);

      expect(list.status).toBe(200);
      expect(
        list.body.flags.some(
          (item: { id: number }) => item.id === temporaryFlagId,
        ),
      ).toBe(false);
    });

    it('crée une phase, qualifie un participant puis supprime la phase', async () => {
      const created = await request(server)
        .post(`/api/hackathons/${hackathonId}/phases`)
        .set('Cookie', users.organizer.cookies)
        .send({
          name: `Phase E2E ${stamp}`,
          phaseType: 'qualification',
          start: new Date(Date.now() + 3600_000).toISOString(),
          end: new Date(Date.now() + 7200_000).toISOString(),
          position: 1,
        });

      expect(created.status).toBe(201);
      const phaseId = created.body.phase.id;

      const list = await request(server).get(
        `/api/hackathons/${hackathonId}/phases`,
      );
      expect(list.status).toBe(200);
      expect(
        list.body.phases.some((phase: { id: number }) => phase.id === phaseId),
      ).toBe(true);

      const qualified = await request(server)
        .post(`/api/hackathons/${hackathonId}/phases/${phaseId}/qualify`)
        .set('Cookie', users.organizer.cookies)
        .send({ userId: users.participant.id });
      expect(qualified.status).toBe(201);

      const qualifications = await request(server)
        .get(`/api/hackathons/${hackathonId}/phases/${phaseId}/qualifications`)
        .set('Cookie', users.organizer.cookies);
      expect(qualifications.status).toBe(200);
      expect(
        qualifications.body.qualifications.some(
          (item: { userId: number }) => item.userId === users.participant.id,
        ),
      ).toBe(true);

      const removed = await request(server)
        .delete(`/api/phases/${phaseId}`)
        .set('Cookie', users.organizer.cookies);
      expect(removed.status).toBe(204);
    });

    it('soumet un projet, l’évalue avec un juge et expose le score', async () => {
      await register('judge', UserRole.judge);

      const project = await request(server)
        .post('/api/projects')
        .set('Cookie', users.participant.cookies)
        .send({
          name: `Projet E2E ${stamp}`,
          description: 'Solution complète développée pendant le hackathon.',
          teamId,
          hackathonId,
          challengeId,
          repositoryUrl: 'https://github.com/example/e2e',
          technologies: 'NestJS, Next.js',
        });

      expect(project.status).toBe(201);
      projectId = project.body.project.id;

      const evaluation = await request(server)
        .post(`/api/projects/${projectId}/evaluations`)
        .set('Cookie', users.judge.cookies)
        .send({
          score: 92,
          criteria: 'Qualité du code et pertinence',
          comments: 'Très bonne architecture.',
        });

      expect(evaluation.status).toBe(201);

      const detail = await request(server).get(`/api/projects/${projectId}`);
      expect(detail.status).toBe(200);
      expect(detail.body.project.score).toBe(92);
      expect(detail.body.project.evaluations).toHaveLength(1);
    });
  });

  describe('Uploads et stockage objet (local)', () => {
    it('téléverse un avatar et le sert depuis /uploads', async () => {
      const uploaded = await request(server)
        .post('/api/uploads/avatar')
        .set('Cookie', users.participant.cookies)
        .attach('file', Buffer.from('fake-png-content'), {
          filename: 'avatar.png',
          contentType: 'image/png',
        });

      expect(uploaded.status).toBe(201);
      expect(uploaded.body.user.profilePicture).toMatch(/^\/uploads\/avatars\//);

      const served = await request(server).get(
        uploaded.body.user.profilePicture,
      );
      expect(served.status).toBe(200);

      const invalid = await request(server)
        .post('/api/uploads/avatar')
        .set('Cookie', users.participant.cookies)
        .attach('file', Buffer.from('not an image'), {
          filename: 'notes.txt',
          contentType: 'text/plain',
        });

      expect(invalid.status).toBe(400);
    });

    it('dépose, liste, supprime un livrable de projet', async () => {
      const uploaded = await request(server)
        .post(`/api/projects/${projectId}/attachments`)
        .set('Cookie', users.participant.cookies)
        .attach('file', Buffer.from('%PDF-1.4 fake'), {
          filename: 'livrable.pdf',
          contentType: 'application/pdf',
        });

      expect(uploaded.status).toBe(201);
      const attachment = uploaded.body.attachment;
      expect(attachment.url).toMatch(/^\/uploads\/deliverables\//);

      const list = await request(server)
        .get(`/api/projects/${projectId}/attachments`)
        .set('Cookie', users.participant.cookies);
      expect(list.status).toBe(200);
      expect(list.body.attachments).toHaveLength(1);

      const served = await request(server).get(attachment.url);
      expect(served.status).toBe(200);

      const removed = await request(server)
        .delete(`/api/attachments/${attachment.id}`)
        .set('Cookie', users.participant.cookies);
      expect(removed.status).toBe(204);

      const gone = await request(server).get(attachment.url);
      expect(gone.status).toBe(404);
    });
  });

  describe('Exécution de code asynchrone', () => {
    it('expose le moteur Piston et les langages supportés', async () => {
      const languages = await request(server).get('/api/execute/languages');
      expect(languages.status).toBe(200);
      expect(languages.body.provider).toBe('piston');
      expect(languages.body.languages).toContain('python');
      expect(languages.body.dailyQuota).toBe(50);
    });

    it('met une exécution en file puis récupère le résultat du worker', async () => {
      const created = await request(server)
        .post('/api/execute')
        .set('Cookie', users.participant.cookies)
        .send({ language: 'python', sourceCode: 'print("hello")' });

      expect(created.status).toBe(202);
      const executionId = created.body.execution.id;
      expect(executionId).toBeGreaterThan(0);
      expect(created.body.execution.status).toBe('queued');

      let execution = created.body.execution;

      for (let attempt = 0; attempt < 40; attempt += 1) {
        if (execution.status === 'completed' || execution.status === 'failed') {
          break;
        }

        await new Promise((resolve) => setTimeout(resolve, 250));

        const polled = await request(server)
          .get(`/api/execute/${executionId}`)
          .set('Cookie', users.participant.cookies);

        expect(polled.status).toBe(200);
        execution = polled.body.execution;
      }

      expect(execution.status).toBe('completed');
      expect(execution.provider).toBe('piston');
      expect(execution.output).toContain('Hello from mock');
      expect(execution.exitCode).toBe(0);

      const history = await request(server)
        .get('/api/execute')
        .set('Cookie', users.participant.cookies);
      expect(history.status).toBe(200);
      expect(
        history.body.items.some(
          (item: { id: number }) => item.id === executionId,
        ),
      ).toBe(true);
    });

    it('refuse un langage non supporté et une exécution sans session', async () => {
      const invalid = await request(server)
        .post('/api/execute')
        .set('Cookie', users.participant.cookies)
        .send({ language: 'brainfuck', sourceCode: '+++' });
      expect(invalid.status).toBe(400);

      const anonymous = await request(server)
        .post('/api/execute')
        .send({ language: 'python', sourceCode: 'print(1)' });
      expect(anonymous.status).toBe(401);
    });
  });

  describe('Purge des exécutions', () => {
    it('supprime les exécutions terminées anciennes et conserve les récentes', async () => {
      const participant = users.participant;
      const oldDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

      const [oldCompleted, recentCompleted, oldQueued] = await Promise.all([
        prisma.codeExecution.create({
          data: {
            userId: participant.id,
            language: 'python',
            sourceCode: 'print(1)',
            status: 'completed',
            createdAt: oldDate,
          },
        }),
        prisma.codeExecution.create({
          data: {
            userId: participant.id,
            language: 'python',
            sourceCode: 'print(2)',
            status: 'completed',
          },
        }),
        prisma.codeExecution.create({
          data: {
            userId: participant.id,
            language: 'python',
            sourceCode: 'print(3)',
            status: 'queued',
            createdAt: oldDate,
          },
        }),
      ]);

      const executions = app.get(ExecutionService);
      const result = await executions.purgeExpiredExecutions();

      expect(result.retentionDays).toBe(30);
      expect(result.deleted).toBeGreaterThanOrEqual(1);

      const remaining = await prisma.codeExecution.findMany({
        where: {
          id: { in: [oldCompleted.id, recentCompleted.id, oldQueued.id] },
        },
        select: { id: true },
      });
      const ids = remaining.map((execution) => execution.id);
      expect(ids).not.toContain(oldCompleted.id);
      expect(ids).toContain(recentCompleted.id);
      expect(ids).toContain(oldQueued.id);
    });
  });

  describe('Administration', () => {
    it('réserve les statistiques et la gestion des utilisateurs aux admins', async () => {
      await register('admin', UserRole.admin);

      const forbidden = await request(server)
        .get('/api/admin/stats')
        .set('Cookie', users.participant.cookies);
      expect(forbidden.status).toBe(403);

      const stats = await request(server)
        .get('/api/admin/stats')
        .set('Cookie', users.admin.cookies);
      expect(stats.status).toBe(200);
      expect(stats.body.users.total).toBeGreaterThanOrEqual(6);
      expect(stats.body.hackathons.total).toBeGreaterThanOrEqual(1);

      const usersList = await request(server)
        .get(`/api/admin/users?search=participant_${stamp}`)
        .set('Cookie', users.admin.cookies);
      expect(usersList.status).toBe(200);
      expect(usersList.body.items).toHaveLength(1);
    });

    it('désactive un compte et empêche sa connexion', async () => {
      const target = await register('deactivated');

      const updated = await request(server)
        .patch(`/api/admin/users/${target.id}/status`)
        .set('Cookie', users.admin.cookies)
        .send({ status: UserStatus.inactive });
      expect(updated.status).toBe(200);

      const login = await request(server)
        .post('/api/auth/login')
        .send({ identifier: target.email, password: PASSWORD });
      expect(login.status).toBeGreaterThanOrEqual(400);
      expect(login.status).not.toBe(200);
    });
  });

  describe('Contact', () => {
    it('enregistre un message de contact et journalise l’action', async () => {
      const payload = {
        name: 'Awa Diallo',
        email: `awa_${stamp}@example.com`,
        subject: 'Inscription au hackathon',
        message: 'Bonjour, comment inscrire mon équipe au prochain hackathon ?',
      };

      const response = await request(server).post('/api/contact').send(payload);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.received).toBe(true);

      const log = await prisma.activityLog.findFirst({
        where: { action: 'contact.message', description: { contains: payload.email } },
        orderBy: { createdAt: 'desc' },
      });

      expect(log).not.toBeNull();
      expect(log?.level).toBe('info');
      expect(log?.data).toContain(payload.subject);
    });

    it('refuse un message invalide', async () => {
      const response = await request(server).post('/api/contact').send({
        name: 'A',
        email: 'pas-un-email',
        subject: '',
        message: 'court',
      });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Erreurs et ressources inexistantes', () => {
    it('renvoie 404 sur un hackathon inconnu', async () => {
      const response = await request(server).get('/api/hackathons/999999');
      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.path).toBe('/api/hackathons/999999');
    });

    it('renvoie 404 sur un challenge inconnu', async () => {
      const response = await request(server).get('/api/challenges/999999');
      expect(response.status).toBe(404);
    });
  });
});
