export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Origine de l'API.
 *
 * - vide (défaut) : appels relatifs `/api/*`, proxifiés par Next via
 *   `API_URL` (rewrites). Le navigateur reste sur une seule origine.
 * - renseignée (`https://api.example.com`) : appels directs à l'API, avec
 *   CORS et cookies `SameSite=None; Secure` côté backend.
 *
 * La valeur est figée au build : c'est une variable `NEXT_PUBLIC_*`.
 */
export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(
  /\/+$/,
  '',
);

/** Résout une URL de l'API (route ou fichier `/uploads/...`). */
export function apiUrl(path: string): string {
  if (/^(?:https?:)?\/\//i.test(path) || path.startsWith('data:')) {
    return path;
  }
  return `${API_ORIGIN}${path}`;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const isFormData =
    typeof FormData !== 'undefined' && init.body instanceof FormData;

  const response = await fetch(apiUrl(path), {
    ...init,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init.headers ?? {}),
    },
  });

  const contentType = response.headers.get('content-type');
  const body = contentType?.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const message =
      body?.message ??
      (Array.isArray(body?.message) ? body.message.join(', ') : null) ??
      `Erreur HTTP ${response.status}`;
    throw new ApiError(
      Array.isArray(message) ? message.join(', ') : message,
      response.status,
    );
  }

  // Les réponses vides (204 No Content) n'ont pas de JSON : on renvoie `true`
  // pour que les appelants puissent distinguer un succès d'un échec (`null`).
  return (body ?? true) as T;
}

/** Envoi multipart (avatar, livrable) : pas de Content-Type manuel. */
export function apiUpload<T>(path: string, form: FormData): Promise<T> {
  return apiFetch<T>(path, { method: 'POST', body: form });
}
