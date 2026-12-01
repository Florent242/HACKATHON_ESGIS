import { z } from 'zod';

export const USER_ROLES = [
  'admin',
  'organizer',
  'participant',
  'judge',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const userRoleSchema = z.enum(USER_ROLES);

export const registerSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(100)
    .regex(/^[a-zA-Z0-9_]+$/, {
      message:
        "Le nom d'utilisateur ne peut contenir que des lettres, chiffres et underscores",
    }),
  fullname: z.string().min(3).max(100),
  email: z.string().email().max(255),
  password: z
    .string()
    .min(8)
    .max(72)
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
      message:
        'Le mot de passe doit contenir au moins une minuscule, une majuscule et un chiffre',
    }),
  school: z.string().max(35).optional(),
  specialComp: z.string().max(85).optional(),
  studyLevel: z.string().max(50).optional(),
  number: z.string().max(20).optional(),
});

export const loginSchema = z.object({
  identifier: z.string().min(1).max(255),
  password: z.string().min(8).max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export interface AuthUser {
  id: number;
  username: string;
  fullname: string;
  email: string;
  role: UserRole;
  status: 'active' | 'inactive';
  school: string | null;
  profilePicture: string | null;
  bio: string | null;
  githubUrl: string | null;
  linkedinUrl: string | null;
  createdAt: string;
}

export interface AuthResponse {
  success: boolean;
  user: AuthUser;
  accessToken?: string;
}
