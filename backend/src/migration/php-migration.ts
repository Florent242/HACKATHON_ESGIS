import { randomBytes } from 'node:crypto';
import {
  ChallengeDifficulty,
  HackathonStatus,
  ParticipationStatus,
  Prisma,
  PrismaClient,
  ProjectStatus,
  SubmissionStatus,
  TokenType,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { createConnection, RowDataPacket } from 'mysql2/promise';

/**
 * Migration des données de la plateforme PHP (`hackathon_db`) vers le schéma
 * Prisma de la v2.
 *
 * Le script est idempotent : les lignes déjà présentes (même `id` ou même clé
 * unique) sont ignorées. `dryRun` exécute toute la migration dans une
 * transaction annulée à la fin, ce qui valide les contraintes sans écrire.
 */

type Row = Record<string, unknown>;

const USER_ROLES: readonly UserRole[] = [
  'admin',
  'organizer',
  'participant',
  'judge',
];
const USER_STATUSES: readonly UserStatus[] = ['active', 'inactive'];
const HACKATHON_STATUSES: readonly HackathonStatus[] = [
  'active',
  'inactive',
  'draft',
];
const DIFFICULTIES: readonly ChallengeDifficulty[] = ['easy', 'medium', 'hard'];
const SUBMISSION_STATUSES: readonly SubmissionStatus[] = [
  'active',
  'rejected',
  'pending',
];
const PROJECT_STATUSES: readonly ProjectStatus[] = [
  'ongoing',
  'completed',
  'validated',
  'rejected',
];
const PARTICIPATION_STATUSES: readonly ParticipationStatus[] = [
  'pending',
  'accepted',
  'rejected',
];
const TOKEN_TYPES: readonly TokenType[] = [
  'authentication',
  'password_reset',
  'email_verification',
  'remember_me',
  'api',
];

const SOURCE_TABLES = [
  'users',
  'user_tokens',
  'hackathons',
  'teams',
  'team_members',
  'hackathon_participants',
  'challenges',
  'challenge_submissions',
  'challenge_solves',
  'flags',
  'validated_flags',
  'technologies',
  'challenge_technologies',
  'projects',
  'evaluations',
  'notifications',
  'activity_logs',
  'security_logs',
  'messages',
  'user_progress',
  'top_hackers',
] as const;

const INVITATION_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface TableReport {
  read: number;
  inserted: number;
  skipped: number;
}

export interface MigrationReport {
  dryRun: boolean;
  tables: Record<string, TableReport>;
  warnings: string[];
  warningCount: number;
}

export interface MigrationOptions {
  sourceUrl: string;
  prisma: PrismaClient;
  dryRun?: boolean;
  reset?: boolean;
  onWarning?: (message: string) => void;
}

// ---------------------------------------------------------------------------
// Helpers purs (testés unitairement)
// ---------------------------------------------------------------------------

export function asString(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

export function nullableString(value: unknown): string | null {
  const text = asString(value).trim();
  return text === '' ? null : text;
}

export function asInt(value: unknown, fallback = 0): number {
  const parsed = Number.parseInt(asString(value).trim(), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function optionalInt(value: unknown): number | null {
  const text = asString(value).trim();
  if (text === '') {
    return null;
  }
  const parsed = Number.parseInt(text, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

export function asBoolean(value: unknown, fallback = false): boolean {
  if (value === null || value === undefined) {
    return fallback;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  const text = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'oui'].includes(text)) {
    return true;
  }
  if (['0', 'false', 'no', 'non'].includes(text)) {
    return false;
  }
  return fallback;
}

export function parsePoints(value: unknown): number {
  const text = asString(value).trim().replace(',', '.');
  const parsed = Number.parseFloat(text);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return Math.round(parsed);
}

export function parseDateValue(value: unknown, fallback: Date): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  const text = asString(value).trim();
  if (!text) {
    return fallback;
  }
  // MySQL renvoie `YYYY-MM-DD HH:mm:ss` : on conserve l'heure murale en UTC.
  const normalized = text.includes('T')
    ? text
    : `${text.replace(' ', 'T')}Z`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export function parseJsonValue(
  value: unknown,
): Prisma.InputJsonValue | undefined {
  const text = asString(value).trim();
  if (!text) {
    return undefined;
  }
  try {
    return JSON.parse(text) as Prisma.InputJsonValue;
  } catch {
    return undefined;
  }
}

export function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  const text = asString(value).trim() as T;
  return allowed.includes(text) ? text : fallback;
}

export function generateInvitationCode(used: Set<string>): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const bytes = randomBytes(12);
    const chars = Array.from(bytes, (byte) => INVITATION_ALPHABET[byte % 32]);
    const code = `${chars.slice(0, 4).join('')}-${chars
      .slice(4, 8)
      .join('')}-${chars.slice(8, 12).join('')}`;
    if (!used.has(code)) {
      used.add(code);
      return code;
    }
  }
  throw new Error("Impossible de générer un code d'invitation unique");
}

// ---------------------------------------------------------------------------
// Lecture de la source
// ---------------------------------------------------------------------------

interface SourceData {
  rows: Map<string, Row[]>;
  missingTables: string[];
}

async function readSource(sourceUrl: string): Promise<SourceData> {
  const url = new URL(sourceUrl);
  const connection = await createConnection({
    host: url.hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
    dateStrings: true,
    timezone: 'Z',
    supportBigNumbers: true,
    bigNumberStrings: true,
    // MySQL 8 utilise caching_sha2_password ; en réseau local sans TLS, la clé
    // publique doit être récupérée. En production, passer par TLS.
    allowPublicKeyRetrieval: true,
  });

  try {
    const [tables] = await connection.query<RowDataPacket[]>(
      'SHOW TABLES',
    );
    const available = new Set(
      tables.map((table) => String(Object.values(table)[0])),
    );

    const rows = new Map<string, Row[]>();
    const missingTables: string[] = [];

    for (const name of SOURCE_TABLES) {
      if (!available.has(name)) {
        missingTables.push(name);
        continue;
      }
      const [result] = await connection.query<RowDataPacket[]>(
        `SELECT * FROM \`${name}\``,
      );
      rows.set(name, result as unknown as Row[]);
    }

    return { rows, missingTables };
  } finally {
    await connection.end();
  }
}

// ---------------------------------------------------------------------------
// Migration
// ---------------------------------------------------------------------------

class DryRunRollback extends Error {
  constructor(readonly report: MigrationReport) {
    super('dry-run');
  }
}

const RESET_ORDER = [
  'topHacker',
  'userProgress',
  'message',
  'securityLog',
  'activityLog',
  'notification',
  'evaluation',
  'project',
  'challengeTechnology',
  'validatedFlag',
  'flag',
  'challengeSolve',
  'challengeSubmission',
  'challenge',
  'hackathonParticipant',
  'teamMember',
  'team',
  'hackathon',
  'userToken',
  'user',
] as const;

async function clearTargetData(tx: Prisma.TransactionClient): Promise<void> {
  for (const model of RESET_ORDER) {
    // Les noms de délégués Prisma sont typés ; l'accès dynamique est
    // volontairement contraint pour rester lisible.
    await (tx as unknown as Record<string, { deleteMany(): Promise<unknown> }>)[
      model
    ].deleteMany();
  }
}

/**
 * Vide toutes les tables cibles dans une transaction. Utilisé par le mode
 * `--reset` ; la suppression et l'import partagent la même transaction afin
 * qu'un échec ou un `--dry-run` ne laisse jamais la base à moitié vide.
 */
export async function resetTargetData(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction((tx) => clearTargetData(tx), {
    timeout: 120_000,
  });
}

class PhpMigrator {
  private readonly report: MigrationReport = {
    dryRun: false,
    tables: {},
    warnings: [],
    warningCount: 0,
  };

  private usersById = new Set<number>();
  private userIds = new Set<number>();
  private roleByUserId = new Map<number, UserRole>();
  private userIdByUsername = new Map<string, number>();
  private userIdByEmail = new Map<string, number>();
  private hackathonIds = new Set<number>();
  private teamIds = new Set<number>();
  private challengeIds = new Set<number>();
  private projectIds = new Set<number>();
  private flagIds = new Set<number>();

  constructor(
    private readonly tx: Prisma.TransactionClient,
    private readonly source: SourceData,
    private readonly onWarning?: (message: string) => void,
  ) {}

  getReport(): MigrationReport {
    return this.report;
  }

  async run(): Promise<void> {
    for (const table of this.source.missingTables) {
      this.warn(`Table source absente : ${table} (ignorée)`);
    }

    await this.migrateUsers();
    await this.migrateTokens();
    await this.migrateHackathons();
    await this.migrateTeams();
    await this.migrateTeamMembers();
    await this.migrateParticipants();
    await this.migrateChallenges();
    await this.migrateSubmissions();
    await this.migrateSolves();
    await this.migrateFlags();
    await this.migrateValidatedFlags();
    await this.migrateTechnologies();
    await this.migrateChallengeTechnologies();
    await this.migrateProjects();
    await this.migrateEvaluations();
    await this.migrateNotifications();
    await this.migrateActivityLogs();
    await this.migrateSecurityLogs();
    await this.migrateMessages();
    await this.migrateProgress();
    await this.migrateTopHackers();
  }

  private rows(table: string): Row[] {
    return this.source.rows.get(table) ?? [];
  }

  private warn(message: string): void {
    this.report.warningCount += 1;
    if (this.report.warnings.length < 100) {
      this.report.warnings.push(message);
    }
    this.onWarning?.(message);
  }

  private record(
    table: string,
    read: number,
    inserted: number,
  ): void {
    this.report.tables[table] = {
      read,
      inserted,
      skipped: Math.max(read - inserted, 0),
    };
  }

  private async refresh(collection: 'users' | 'hackathons' | 'teams' | 'challenges' | 'projects' | 'flags'): Promise<void> {
    switch (collection) {
      case 'users': {
        const records = await this.tx.user.findMany({
          select: { id: true, role: true, username: true, email: true },
        });
        this.usersById = new Set(records.map((record) => record.id));
        this.userIds = this.usersById;
        this.roleByUserId = new Map(
          records.map((record) => [record.id, record.role]),
        );
        this.userIdByUsername = new Map(
          records.map((record) => [record.username.toLowerCase(), record.id]),
        );
        this.userIdByEmail = new Map(
          records.map((record) => [record.email.toLowerCase(), record.id]),
        );
        break;
      }
      case 'hackathons': {
        const records = await this.tx.hackathon.findMany({
          select: { id: true },
        });
        this.hackathonIds = new Set(records.map((record) => record.id));
        break;
      }
      case 'teams': {
        const records = await this.tx.team.findMany({ select: { id: true } });
        this.teamIds = new Set(records.map((record) => record.id));
        break;
      }
      case 'challenges': {
        const records = await this.tx.challenge.findMany({
          select: { id: true },
        });
        this.challengeIds = new Set(records.map((record) => record.id));
        break;
      }
      case 'projects': {
        const records = await this.tx.project.findMany({
          select: { id: true },
        });
        this.projectIds = new Set(records.map((record) => record.id));
        break;
      }
      case 'flags': {
        const records = await this.tx.flag.findMany({ select: { id: true } });
        this.flagIds = new Set(records.map((record) => record.id));
        break;
      }
    }
  }

  // -- Utilisateurs ---------------------------------------------------------

  private async migrateUsers(): Promise<void> {
    const rows = this.rows('users');
    const data: Prisma.UserCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const id = asInt(row.id);
      const email = asString(row.email).trim().toLowerCase();
      if (!id || !email) {
        this.warn(`users#${row.id} ignoré (id ou email manquant)`);
        continue;
      }

      const role = pickEnum(row.role, USER_ROLES, 'participant');
      if (asString(row.role) && asString(row.role) !== role) {
        this.warn(`users#${id} : rôle inconnu « ${asString(row.role)} » → ${role}`);
      }

      data.push({
        id,
        username:
          asString(row.username).trim() || `utilisateur-${id}`,
        fullname: asString(row.fullname).trim() || `Utilisateur ${id}`,
        school: nullableString(row.school),
        email,
        password: asString(row.password),
        specialComp: nullableString(row.special_comp),
        ideaProject: nullableString(row.idea_project),
        studyLevel: nullableString(row.study_level),
        number: nullableString(row.number),
        role,
        profilePicture: nullableString(row.profile_picture),
        bio: nullableString(row.bio),
        githubUrl: nullableString(row.github_url),
        linkedinUrl: nullableString(row.linkedin_url),
        createdAt: parseDateValue(row.created_at, now),
        updatedAt: parseDateValue(row.updated_at, now),
        status: pickEnum(row.status, USER_STATUSES, 'active'),
        // Les comptes historiques sont considérés comme vérifiés.
        emailVerifiedAt: parseDateValue(row.created_at, now),
      });
    }

    const result = await this.tx.user.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('users', rows.length, result.count);
    await this.refresh('users');
  }

  // -- Tokens ---------------------------------------------------------------

  private async migrateTokens(): Promise<void> {
    const rows = this.rows('user_tokens');
    const data: Prisma.UserTokenCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      const token = asString(row.token).trim();
      if (!this.usersById.has(userId)) {
        this.warn(`user_tokens#${row.id} ignoré (utilisateur ${userId} absent)`);
        continue;
      }
      if (!token) {
        this.warn(`user_tokens#${row.id} ignoré (token vide)`);
        continue;
      }

      data.push({
        id: asInt(row.id),
        userId,
        token,
        refreshToken: nullableString(row.refresh_token),
        type: pickEnum(row.type, TOKEN_TYPES, 'authentication'),
        expiresAt: parseDateValue(row.expires_at, now),
        createdAt: parseDateValue(row.created_at, now),
        updatedAt: parseDateValue(row.updated_at, now),
        used: asBoolean(row.used),
        revoked: asBoolean(row.revoked),
        userAgent: nullableString(row.user_agent),
        ipAddress: nullableString(row.ip_address),
      });
    }

    const result = await this.tx.userToken.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('user_tokens', rows.length, result.count);
  }

  // -- Hackathons -----------------------------------------------------------

  private async migrateHackathons(): Promise<void> {
    const rows = this.rows('hackathons');
    const data: Prisma.HackathonCreateManyInput[] = [];
    const now = new Date();

    const fallbackCreator =
      [...this.userIds].find(
        (userId) => this.roleByUserId.get(userId) === 'admin',
      ) ?? [...this.userIds][0];

    if (!fallbackCreator) {
      throw new Error(
        'Aucun utilisateur en base cible : importez les utilisateurs avant les hackathons.',
      );
    }

    for (const row of rows) {
      const id = asInt(row.id);
      if (!id) {
        continue;
      }
      const createdBy = asInt(row.created_by);
      const createdById = this.usersById.has(createdBy)
        ? createdBy
        : fallbackCreator;
      if (createdById !== createdBy) {
        this.warn(
          `hackathons#${id} : créateur ${createdBy} absent → ${createdById}`,
        );
      }

      const startDate = parseDateValue(row.start_date, now);
      data.push({
        id,
        name: asString(row.name).trim() || `Hackathon ${id}`,
        description: asString(row.description),
        startDate,
        endDate: parseDateValue(row.end_date, startDate),
        location: nullableString(row.location),
        maxTeams: Math.max(asInt(row.max_teams, 10), 1),
        maxTeamMembers: Math.max(asInt(row.max_team_members, 4), 1),
        rules: asString(row.rules),
        prizes: nullableString(row.prizes),
        createdById,
        createdAt: parseDateValue(row.created_at, now),
        updatedAt: parseDateValue(row.updated_at, now),
        status: pickEnum(row.status, HACKATHON_STATUSES, 'active'),
      });
    }

    const result = await this.tx.hackathon.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('hackathons', rows.length, result.count);
    await this.refresh('hackathons');
  }

  // -- Équipes --------------------------------------------------------------

  private async migrateTeams(): Promise<void> {
    const rows = this.rows('teams');
    const data: Prisma.TeamCreateManyInput[] = [];
    const now = new Date();

    const existing = await this.tx.team.findMany({
      select: { invitationCode: true },
    });
    const usedCodes = new Set(
      existing
        .map((team) => team.invitationCode)
        .filter((code): code is string => Boolean(code)),
    );

    for (const row of rows) {
      const id = asInt(row.id);
      const hackathonId = asInt(row.hackathon_id);
      const leaderId = asInt(row.leader_id);

      if (!id) {
        continue;
      }
      if (!this.hackathonIds.has(hackathonId)) {
        this.warn(`teams#${id} ignoré (hackathon ${hackathonId} absent)`);
        continue;
      }
      if (!this.usersById.has(leaderId)) {
        this.warn(`teams#${id} ignoré (leader ${leaderId} absent)`);
        continue;
      }

      data.push({
        id,
        name: asString(row.name).trim() || `Équipe ${id}`,
        hackathonId,
        leaderId,
        invitationCode: generateInvitationCode(usedCodes),
        createdAt: parseDateValue(row.created_at, now),
        updatedAt: parseDateValue(row.updated_at, now),
      });
    }

    const result = await this.tx.team.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('teams', rows.length, result.count);
    await this.refresh('teams');
  }

  private async migrateTeamMembers(): Promise<void> {
    const rows = this.rows('team_members');
    const data: Prisma.TeamMemberCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      const teamId = asInt(row.team_id);
      if (!this.usersById.has(userId) || !this.teamIds.has(teamId)) {
        this.warn(
          `team_members#${row.id} ignoré (utilisateur ${userId} ou équipe ${teamId} absent)`,
        );
        continue;
      }
      data.push({
        id: asInt(row.id),
        userId,
        teamId,
        joinedAt: parseDateValue(row.joined_at, now),
      });
    }

    const result = await this.tx.teamMember.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('team_members', rows.length, result.count);
  }

  private async migrateParticipants(): Promise<void> {
    const rows = this.rows('hackathon_participants');
    const data: Prisma.HackathonParticipantCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      const teamId = asInt(row.team_id);
      const hackathonId = asInt(row.hackathon_id);
      if (
        !this.usersById.has(userId) ||
        !this.teamIds.has(teamId) ||
        !this.hackathonIds.has(hackathonId)
      ) {
        this.warn(
          `hackathon_participants#${row.id} ignoré (référence absente)`,
        );
        continue;
      }
      data.push({
        id: asInt(row.id),
        userId,
        teamId,
        hackathonId,
        participationStatus: pickEnum(
          row.participation_status,
          PARTICIPATION_STATUSES,
          'pending',
        ),
        joinedAt: parseDateValue(row.joined_at, now),
      });
    }

    const result = await this.tx.hackathonParticipant.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('hackathon_participants', rows.length, result.count);
  }

  // -- Challenges -----------------------------------------------------------

  private async migrateChallenges(): Promise<void> {
    const rows = this.rows('challenges');
    const data: Prisma.ChallengeCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const id = asInt(row.id);
      const hackathonId = asInt(row.hackathon_id);
      if (!id || !this.hackathonIds.has(hackathonId)) {
        this.warn(
          `challenges#${row.id} ignoré (hackathon ${hackathonId} absent)`,
        );
        continue;
      }

      const createdByRaw = asString(row.created_by).trim();
      let createdById: number | null = null;
      if (/^\d+$/.test(createdByRaw)) {
        const candidate = Number.parseInt(createdByRaw, 10);
        createdById = this.usersById.has(candidate) ? candidate : null;
      } else if (createdByRaw) {
        const lookup = createdByRaw.toLowerCase();
        createdById =
          this.userIdByUsername.get(lookup) ??
          this.userIdByEmail.get(lookup) ??
          null;
      }
      if (createdByRaw && createdById === null) {
        this.warn(
          `challenges#${id} : créateur « ${createdByRaw} » introuvable → null`,
        );
      }

      const points = parsePoints(row.points);
      if (asString(row.points).trim() && !/^\d+$/.test(asString(row.points).trim())) {
        this.warn(
          `challenges#${id} : points « ${asString(row.points)} » convertis en ${points}`,
        );
      }

      data.push({
        id,
        title: asString(row.title).trim() || `Challenge ${id}`,
        type: nullableString(row.type),
        points,
        description: asString(row.description),
        difficulty: pickEnum(row.difficulty, DIFFICULTIES, 'medium'),
        hackathonId,
        createdAt: parseDateValue(row.created_at, now),
        createdById,
        updatedAt: parseDateValue(row.updated_at, now),
      });
    }

    const result = await this.tx.challenge.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('challenges', rows.length, result.count);
    await this.refresh('challenges');
  }

  private async migrateSubmissions(): Promise<void> {
    const rows = this.rows('challenge_submissions');
    const data: Prisma.ChallengeSubmissionCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      const challengeId = asInt(row.challenge_id);
      if (!this.usersById.has(userId) || !this.challengeIds.has(challengeId)) {
        this.warn(`challenge_submissions#${row.id} ignoré (référence absente)`);
        continue;
      }
      data.push({
        id: asInt(row.id),
        userId,
        challengeId,
        submissionValue: nullableString(row.submission_value),
        status: pickEnum(row.status, SUBMISSION_STATUSES, 'pending'),
        points: asInt(row.points),
        createdAt: parseDateValue(row.created_at, now),
        updatedAt: parseDateValue(row.updated_at, now),
      });
    }

    const result = await this.tx.challengeSubmission.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('challenge_submissions', rows.length, result.count);
  }

  private async migrateSolves(): Promise<void> {
    const rows = this.rows('challenge_solves');
    const data: Prisma.ChallengeSolveCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      const challengeId = asInt(row.challenge_id);
      if (!this.usersById.has(userId) || !this.challengeIds.has(challengeId)) {
        this.warn(`challenge_solves#${row.solve_id} ignoré (référence absente)`);
        continue;
      }
      data.push({
        solveId: asInt(row.solve_id),
        userId,
        challengeId,
        solvedAt: parseDateValue(row.solved_at, now),
      });
    }

    const result = await this.tx.challengeSolve.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('challenge_solves', rows.length, result.count);
  }

  private async migrateFlags(): Promise<void> {
    const rows = this.rows('flags');
    const data: Prisma.FlagCreateManyInput[] = [];

    for (const row of rows) {
      const challengeId = asInt(row.challenge_id);
      if (!this.challengeIds.has(challengeId)) {
        this.warn(`flags#${row.id} ignoré (challenge ${challengeId} absent)`);
        continue;
      }
      data.push({
        id: asInt(row.id),
        challengeId,
        name: asString(row.name).trim() || `flag-${asInt(row.id)}`,
        value: asString(row.value),
        points: asInt(row.points),
        description: nullableString(row.description),
      });
    }

    const result = await this.tx.flag.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('flags', rows.length, result.count);
    await this.refresh('flags');
  }

  private async migrateValidatedFlags(): Promise<void> {
    const rows = this.rows('validated_flags');
    const data: Prisma.ValidatedFlagCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      const flagId = asInt(row.flag_id);
      if (!this.usersById.has(userId) || !this.flagIds.has(flagId)) {
        this.warn(`validated_flags#${row.id} ignoré (référence absente)`);
        continue;
      }
      data.push({
        id: asInt(row.id),
        userId,
        flagId,
        validatedAt: parseDateValue(row.validated_at, now),
      });
    }

    const result = await this.tx.validatedFlag.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('validated_flags', rows.length, result.count);
  }

  private async migrateTechnologies(): Promise<void> {
    const rows = this.rows('technologies');
    const data: Prisma.TechnologyCreateManyInput[] = [];

    for (const row of rows) {
      const name = asString(row.name).trim();
      if (!name) {
        continue;
      }
      data.push({ id: asInt(row.id), name });
    }

    const result = await this.tx.technology.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('technologies', rows.length, result.count);
  }

  private async migrateChallengeTechnologies(): Promise<void> {
    const rows = this.rows('challenge_technologies');
    const technologies = await this.tx.technology.findMany({
      select: { id: true },
    });
    const technologyIds = new Set(technologies.map((item) => item.id));
    const data: Prisma.ChallengeTechnologyCreateManyInput[] = [];

    for (const row of rows) {
      const challengeId = asInt(row.challenge_id);
      const technologyId = asInt(row.technology_id);
      if (
        !this.challengeIds.has(challengeId) ||
        !technologyIds.has(technologyId)
      ) {
        this.warn('challenge_technologies : référence absente, ligne ignorée');
        continue;
      }
      data.push({ challengeId, technologyId });
    }

    const result = await this.tx.challengeTechnology.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('challenge_technologies', rows.length, result.count);
  }

  // -- Projets et évaluations ----------------------------------------------

  private async migrateProjects(): Promise<void> {
    const rows = this.rows('projects');
    const data: Prisma.ProjectCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const id = asInt(row.id);
      const teamId = asInt(row.team_id);
      const hackathonId = asInt(row.hackathon_id);
      const challengeId = asInt(row.challenge_id);

      if (!id) {
        continue;
      }
      if (
        !this.teamIds.has(teamId) ||
        !this.hackathonIds.has(hackathonId) ||
        !this.challengeIds.has(challengeId)
      ) {
        this.warn(
          `projects#${id} ignoré (équipe ${teamId}, hackathon ${hackathonId} ou challenge ${challengeId} absent)`,
        );
        continue;
      }

      data.push({
        id,
        name: asString(row.name).trim() || `Projet ${id}`,
        description: asString(row.description),
        status: pickEnum(row.status, PROJECT_STATUSES, 'ongoing'),
        repositoryUrl: nullableString(row.repository_url),
        demoUrl: nullableString(row.demo_url),
        documentationUrl: nullableString(row.documentation_url),
        teamId,
        hackathonId,
        challengeId,
        technologies: nullableString(row.technologies),
        score: optionalInt(row.score),
        judgesComments: nullableString(row.judges_comments),
        evaluationCriteria: nullableString(row.evaluation_criteria),
        version: nullableString(row.version) ?? '1.0',
        ruleCompliance: asBoolean(row.rule_compliance, true),
        securityIssues: nullableString(row.security_issues),
        createdAt: parseDateValue(row.created_at, now),
        updatedAt: parseDateValue(row.updated_at, now),
      });
    }

    const result = await this.tx.project.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('projects', rows.length, result.count);
    await this.refresh('projects');
  }

  private async migrateEvaluations(): Promise<void> {
    const rows = this.rows('evaluations');
    const data: Prisma.EvaluationCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const projectId = asInt(row.project_id);
      const judgeId = asInt(row.judge_id);
      if (!this.projectIds.has(projectId) || !this.usersById.has(judgeId)) {
        this.warn(`evaluations#${row.id} ignoré (référence absente)`);
        continue;
      }
      data.push({
        id: asInt(row.id),
        projectId,
        judgeId,
        score: asInt(row.score),
        comments: nullableString(row.comments),
        criteria: asString(row.criteria),
        createdAt: parseDateValue(row.created_at, now),
      });
    }

    const result = await this.tx.evaluation.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('evaluations', rows.length, result.count);
  }

  // -- Notifications, logs, messages --------------------------------------

  private async migrateNotifications(): Promise<void> {
    const rows = this.rows('notifications');
    const data: Prisma.NotificationCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      if (!this.usersById.has(userId)) {
        this.warn(`notifications#${row.id} ignoré (utilisateur absent)`);
        continue;
      }
      data.push({
        id: asInt(row.id),
        userId,
        message: asString(row.message),
        readStatus: asBoolean(row.read_status),
        createdAt: parseDateValue(row.created_at, now),
      });
    }

    const result = await this.tx.notification.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('notifications', rows.length, result.count);
  }

  private async migrateActivityLogs(): Promise<void> {
    const rows = this.rows('activity_logs');
    const data: Prisma.ActivityLogCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const rawUserId = optionalInt(row.user_id);
      const userId =
        rawUserId !== null && this.usersById.has(rawUserId)
          ? rawUserId
          : null;
      data.push({
        id: asInt(row.id),
        userId,
        action: asString(row.action) || 'unknown',
        description: nullableString(row.description),
        data: nullableString(row.data),
        ipAddress: nullableString(row.ip_address),
        userAgent: nullableString(row.user_agent),
        level: nullableString(row.level) ?? 'info',
        createdAt: parseDateValue(row.created_at, now),
      });
    }

    const result = await this.tx.activityLog.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('activity_logs', rows.length, result.count);
  }

  private async migrateSecurityLogs(): Promise<void> {
    const rows = this.rows('security_logs');
    const data: Prisma.SecurityLogCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      if (!this.usersById.has(userId)) {
        this.warn(`security_logs#${row.id} ignoré (utilisateur absent)`);
        continue;
      }
      data.push({
        id: asInt(row.id),
        userId,
        eventType: asString(row.event_type) || 'unknown',
        ipAddress: asString(row.ip_address),
        userAgent: asString(row.user_agent),
        details: nullableString(row.details),
        createdAt: parseDateValue(row.created_at, now),
      });
    }

    const result = await this.tx.securityLog.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('security_logs', rows.length, result.count);
  }

  private async migrateMessages(): Promise<void> {
    const rows = this.rows('messages');
    const data: Prisma.MessageCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const authorId = asInt(row.auteur_id);
      const hackathonId = asInt(row.hackathon_id);
      if (!this.usersById.has(authorId) || !this.hackathonIds.has(hackathonId)) {
        this.warn(`messages#${row.id} ignoré (référence absente)`);
        continue;
      }
      data.push({
        id: asInt(row.id),
        authorId,
        hackathonId,
        message: asString(row.message),
        sentAt: parseDateValue(row.date_envoi, now),
      });
    }

    const result = await this.tx.message.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('messages', rows.length, result.count);
  }

  private async migrateProgress(): Promise<void> {
    const rows = this.rows('user_progress');
    const data: Prisma.UserProgressCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      const challengeId = asInt(row.challenge_id);
      if (!this.usersById.has(userId) || !this.challengeIds.has(challengeId)) {
        this.warn(`user_progress#${row.id} ignoré (référence absente)`);
        continue;
      }

      const progressData = parseJsonValue(row.progress_data);
      data.push({
        id: asInt(row.id),
        userId,
        challengeId,
        startDate: parseDateValue(row.start_date, now),
        lastUpdated: parseDateValue(row.last_updated, now),
        status: nullableString(row.status) ?? 'ongoing',
        progressData: progressData ?? Prisma.DbNull,
      });
    }

    const result = await this.tx.userProgress.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('user_progress', rows.length, result.count);
  }

  private async migrateTopHackers(): Promise<void> {
    const rows = this.rows('top_hackers');
    const data: Prisma.TopHackerCreateManyInput[] = [];
    const now = new Date();

    for (const row of rows) {
      const userId = asInt(row.user_id);
      if (!this.usersById.has(userId)) {
        this.warn(`top_hackers#${row.ranking} ignoré (utilisateur absent)`);
        continue;
      }
      data.push({
        ranking: asInt(row.ranking),
        userId,
        username: asString(row.username) || `utilisateur-${userId}`,
        points: asInt(row.points),
        lastUpdated: parseDateValue(row.last_updated, now),
      });
    }

    const result = await this.tx.topHacker.createMany({
      data,
      skipDuplicates: true,
    });
    this.record('top_hackers', rows.length, result.count);
  }
}

export async function migratePhpData(
  options: MigrationOptions,
): Promise<MigrationReport> {
  const source = await readSource(options.sourceUrl);

  if (options.dryRun) {
    try {
      await options.prisma.$transaction(
        async (tx) => {
          if (options.reset) {
            await clearTargetData(tx);
          }
          const migrator = new PhpMigrator(tx, source, options.onWarning);
          await migrator.run();
          throw new DryRunRollback(migrator.getReport());
        },
        { timeout: 10 * 60_000, maxWait: 10_000 },
      );
    } catch (error) {
      if (error instanceof DryRunRollback) {
        const report = error.report;
        report.dryRun = true;
        return report;
      }
      throw error;
    }
  }

  const report = await options.prisma.$transaction(
    async (tx) => {
      if (options.reset) {
        await clearTargetData(tx);
      }
      const migrator = new PhpMigrator(tx, source, options.onWarning);
      await migrator.run();
      return migrator.getReport();
    },
    { timeout: 10 * 60_000, maxWait: 10_000 },
  );

  return report;
}
