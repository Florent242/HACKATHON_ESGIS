const UNIT_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
};

/**
 * Convertit une durée type "15m", "30d", "12h" ou "900" en secondes.
 */
export function parseDurationToSeconds(value: string): number {
  const trimmed = value.trim();

  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }

  const match = /^(\d+)([smhd])$/.exec(trimmed);
  if (!match) {
    throw new Error(
      `Durée invalide : "${value}". Utilisez par exemple 15m, 12h ou 30d.`,
    );
  }

  const [, amount, unit] = match;
  return Number(amount) * UNIT_SECONDS[unit];
}
