import {
  asBoolean,
  asInt,
  generateInvitationCode,
  nullableString,
  optionalInt,
  parseDateValue,
  parseJsonValue,
  parsePoints,
  pickEnum,
} from './php-migration';

describe('Migration PHP — helpers', () => {
  it('convertit les points textuels en entier', () => {
    expect(parsePoints('100')).toBe(100);
    expect(parsePoints(' 42 ')).toBe(42);
    expect(parsePoints('12,5')).toBe(13);
    expect(parsePoints('')).toBe(0);
    expect(parsePoints('beaucoup')).toBe(0);
    expect(parsePoints(null)).toBe(0);
  });

  it('normalise les chaînes et les entiers', () => {
    expect(nullableString('  ')).toBeNull();
    expect(nullableString(' ESGis ')).toBe('ESGis');
    expect(asInt('12')).toBe(12);
    expect(asInt('x', 7)).toBe(7);
    expect(optionalInt('')).toBeNull();
    expect(optionalInt('0')).toBe(0);
    expect(optionalInt('nope')).toBeNull();
  });

  it('interprète les booléens MySQL', () => {
    expect(asBoolean(1)).toBe(true);
    expect(asBoolean('0')).toBe(false);
    expect(asBoolean('oui', false)).toBe(true);
    expect(asBoolean(null, true)).toBe(true);
  });

  it('conserve l’heure murale des dates MySQL en UTC', () => {
    const date = parseDateValue('2025-04-07 21:32:00', new Date(0));
    expect(date.toISOString()).toBe('2025-04-07T21:32:00.000Z');
    expect(parseDateValue('invalide', new Date(0)).toISOString()).toBe(
      '1970-01-01T00:00:00.000Z',
    );
  });

  it('parse le JSON de progression et ignore le JSON invalide', () => {
    expect(parseJsonValue('{"étapes":[1,2]}')).toEqual({ étapes: [1, 2] });
    expect(parseJsonValue('pas du json')).toBeUndefined();
    expect(parseJsonValue('')).toBeUndefined();
  });

  it('retombe sur la valeur par défaut des enums inconnus', () => {
    expect(pickEnum('judge', ['admin', 'participant'] as const, 'participant')).toBe(
      'participant',
    );
    expect(pickEnum('admin', ['admin', 'participant'] as const, 'participant')).toBe(
      'admin',
    );
  });

  it('génère des codes d’invitation uniques au bon format', () => {
    const used = new Set<string>(['AAAA-BBBB-CCCC']);
    const first = generateInvitationCode(used);
    const second = generateInvitationCode(used);

    expect(first).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(first).not.toBe('AAAA-BBBB-CCCC');
    expect(second).not.toBe(first);
    expect(used.has(first)).toBe(true);
  });
});
