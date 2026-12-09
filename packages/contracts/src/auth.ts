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
    .min(3, "Le nom d'utilisateur doit contenir au moins 3 caractères")
    .max(100, "Le nom d'utilisateur ne peut pas dépasser 100 caractères")
    .regex(/^[a-zA-Z0-9_]+$/, {
      message:
        "Le nom d'utilisateur ne peut contenir que des lettres, chiffres et underscores",
    }),
  fullname: z
    .string()
    .min(3, 'Le nom complet doit contenir au moins 3 caractères')
    .max(100, 'Le nom complet ne peut pas dépasser 100 caractères'),
  email: z
    .string()
    .email('Adresse email invalide')
    .max(255, "L'adresse email ne peut pas dépasser 255 caractères"),
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .max(72, 'Le mot de passe ne peut pas dépasser 72 caractères')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
      message:
        'Le mot de passe doit contenir au moins une minuscule, une majuscule et un chiffre',
    }),
  school: z
    .string()
    .max(35, "L'école ne peut pas dépasser 35 caractères")
    .optional(),
  specialComp: z
    .string()
    .max(85, 'La spécialité ne peut pas dépasser 85 caractères')
    .optional(),
  studyLevel: z
    .string()
    .max(50, "Le niveau d'étude ne peut pas dépasser 50 caractères")
    .optional(),
  number: z
    .string()
    .max(20, 'Le numéro ne peut pas dépasser 20 caractères')
    .optional(),
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .min(1, 'Identifiant requis')
    .max(255, "L'identifiant ne peut pas dépasser 255 caractères"),
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères')
    .max(72, 'Le mot de passe ne peut pas dépasser 72 caractères'),
});

export const verifyEmailSchema = z.object({
  token: z.string().min(10, 'Token invalide').max(255, 'Token invalide'),
});

export const resendVerificationSchema = z.object({
  email: z
    .string()
    .email('Adresse email invalide')
    .max(255, "L'adresse email ne peut pas dépasser 255 caractères"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;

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
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthResponse {
  success: boolean;
  user: AuthUser;
  accessToken?: string;
}

export interface RegisterResponse {
  success: boolean;
  user: AuthUser;
  requiresEmailVerification: true;
  message: string;
}

export interface MessageResponse {
  success: boolean;
  message: string;
}
