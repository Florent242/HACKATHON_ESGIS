export type UserRole = 'admin' | 'organizer' | 'participant' | 'judge';

export interface UserSummary {
  id: number;
  username: string;
  fullname: string;
  profilePicture: string | null;
  school?: string | null;
}

export interface Hackathon {
  id: number;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  location: string | null;
  maxTeams: number;
  maxTeamMembers: number;
  rules: string;
  prizes: string | null;
  status: 'draft' | 'active' | 'completed' | 'archived';
  createdAt: string;
  createdBy?: UserSummary;
  _count?: {
    teams: number;
    participants: number;
    challenges: number;
    projects: number;
  };
  challenges?: ChallengeSummary[];
}

export interface ChallengeSummary {
  id: number;
  title: string;
  type: string | null;
  points: number;
  difficulty: 'easy' | 'medium' | 'hard' | 'insane';
  description?: string;
  hackathonId?: number;
  hackathon?: { id: number; name: string };
  technologies?: { technology: { id: number; name: string } }[];
  flags?: { id: number; name: string; points: number; description: string | null }[];
  _count?: { submissions: number; solves: number };
}

export interface ChallengeDetail extends ChallengeSummary {
  description: string;
  createdAt: string;
  hackathon: {
    id: number;
    name: string;
    startDate: string;
    endDate: string;
    status: string;
  };
}

export interface AdminChallenge extends ChallengeSummary {
  createdAt: string;
  createdBy?: UserSummary;
  _count?: { submissions: number; solves: number; flags: number };
}

export interface AdminResource {
  id: number;
  hackathonId: number;
  title: string;
  description: string | null;
  type: string;
  url: string;
  createdAt: string;
  hackathon: { id: number; name: string };
  createdBy: UserSummary;
}

export interface Team {
  id: number;
  name: string;
  hackathonId: number;
  leaderId: number;
  invitationCode?: string;
  createdAt: string;
  leader: UserSummary;
  hackathon: {
    id: number;
    name: string;
    startDate: string;
    endDate: string;
    maxTeamMembers: number;
    status: string;
  };
  members: TeamMember[];
  _count?: { members: number; projects: number };
}

export interface TeamMember {
  id: number;
  userId: number;
  teamId: number;
  joinedAt: string;
  user: UserSummary;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  status: 'ongoing' | 'submitted' | 'validated' | 'rejected';
  repositoryUrl: string | null;
  demoUrl: string | null;
  documentationUrl: string | null;
  teamId: number;
  hackathonId: number;
  challengeId: number;
  technologies: string | null;
  score: number | null;
  judgesComments: string | null;
  version: string | null;
  team?: { id: number; name: string; leaderId: number };
  hackathon?: { id: number; name: string };
  challenge?: { id: number; title: string; points: number };
  evaluations?: Evaluation[];
  _count?: { evaluations: number };
}

export interface Evaluation {
  id: number;
  projectId: number;
  judgeId: number;
  score: number;
  comments: string | null;
  criteria: string;
  createdAt: string;
  judge: UserSummary;
}

export interface Attachment {
  id: number;
  projectId: number;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  createdAt: string;
  uploadedBy?: UserSummary;
}

export interface LeaderboardRow {
  rank: number;
  user: UserSummary;
  points: number;
  solvedChallenges: number;
  submissions: number;
}

export interface TopHacker {
  rank: number;
  id: number;
  username: string;
  fullname: string;
  profilePicture: string | null;
  school: string | null;
  points: number;
  _count: { challengeSolves: number; challengeSubmissions: number };
}

export interface Phase {
  id: number;
  hackathonId: number;
  name: string;
  phaseType: string;
  start: string;
  end: string;
  position: number;
  frozenLeaderboard: boolean;
  _count?: { qualifications: number; scores: number };
}

export interface Resource {
  id: number;
  hackathonId: number;
  title: string;
  description: string | null;
  type: string;
  url: string;
  createdAt: string;
}

export interface Message {
  id: number;
  hackathonId: number;
  authorId: number;
  message: string;
  sentAt: string;
  author: UserSummary;
}

export interface NotificationItem {
  id: number;
  userId: number;
  message: string;
  readStatus: boolean;
  createdAt: string;
}

export interface TeamRequest {
  id: number;
  teamId: number;
  userId: number;
  status: string;
  joinedAt: string;
  user: UserSummary;
}

export interface DashboardStats {
  validatedFlags: number;
  devChallenges: number;
  ongoingDevChallenges: number;
  hackingChallenges: number;
  ongoingChallenges: number;
  submittedProjects: number;
  teams: number;
  totalPoints: number;
  pointsChange: number;
  pointsChangePercent: number;
  progressPercent: number;
}

export interface ActivityItem {
  id: number;
  action: string;
  description: string;
  level: string;
  createdAt: string;
  user?: UserSummary;
}

export interface AdminStats {
  users: { total: number; active: number; judges: number };
  hackathons: { total: number; active: number };
  teams: number;
  challenges: number;
  projects: number;
  submissions: { total: number; pending: number };
  validatedFlags: number;
  averageProjectScore: number;
  popularChallenges: ChallengeSummary[];
  recentActivity: ActivityItem[];
}

export interface AdminUser {
  id: number;
  username: string;
  fullname: string;
  email: string;
  school: string | null;
  role: UserRole;
  status: 'active' | 'inactive';
  profilePicture: string | null;
  createdAt: string;
  _count?: {
    challengeSolves: number;
    challengeSubmissions: number;
    evaluations: number;
    teamMemberships: number;
  };
}

export interface Submission {
  id: number;
  userId: number;
  challengeId: number;
  submissionValue: string;
  status: 'active' | 'rejected' | 'pending';
  points: number;
  createdAt: string;
  user: UserSummary;
  challenge: {
    id: number;
    title: string;
    type: string | null;
    points: number;
    hackathon: { id: number; name: string };
  };
}

export interface ExecutionResult {
  id: number;
  language: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  stdout: string | null;
  stderr: string | null;
  output: string | null;
  exitCode: number | null;
  durationMs: number | null;
  provider: string | null;
  error: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export interface ExecutionLanguages {
  success: boolean;
  provider: 'judge0' | 'piston' | null;
  languages: string[];
  maxSourceBytes: number;
  timeoutMs: number;
  dailyQuota: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  success: boolean;
  items: T[];
  pagination?: Pagination;
  total?: number;
  page?: number;
  limit?: number;
}
