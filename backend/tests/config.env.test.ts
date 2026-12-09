import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

const valid = { JWT_SECRET: 'a-real-secret', FRONTEND_URL: 'http://localhost:5173' };

describe('parseEnv', () => {
  it('fails with a clear error when JWT_SECRET is missing', () => {
    expect(() => parseEnv({ FRONTEND_URL: valid.FRONTEND_URL })).toThrow(
      /JWT_SECRET es obligatorio/,
    );
  });

  it('fails when JWT_SECRET is blank', () => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: '   ' })).toThrow(
      /JWT_SECRET no puede estar vacío/,
    );
  });

  it.each(['cambia-esto-por-un-secreto-aleatorio', 'tu_secreto_super_seguro_para_desarrollo_local'])(
    'rejects the example JWT_SECRET %s and says how to generate one',
    (secret) => {
      expect(() => parseEnv({ ...valid, JWT_SECRET: secret })).toThrow(/openssl rand -hex 32/);
    },
  );

  it('fails when FRONTEND_URL is missing', () => {
    expect(() => parseEnv({ JWT_SECRET: valid.JWT_SECRET })).toThrow(/FRONTEND_URL/);
  });

  it('fails when FRONTEND_URL is not a URL', () => {
    expect(() => parseEnv({ ...valid, FRONTEND_URL: 'localhost' })).toThrow(/FRONTEND_URL/);
  });

  it('strips the trailing slash from FRONTEND_URL', () => {
    expect(parseEnv({ ...valid, FRONTEND_URL: 'https://app.example.com/' }).FRONTEND_URL).toBe(
      'https://app.example.com',
    );
  });

  it('returns the validated values', () => {
    expect(parseEnv(valid)).toEqual({ ...valid, DEMO_MODE: false });
  });

  it('parses DEMO_MODE as a boolean', () => {
    expect(parseEnv({ ...valid, DEMO_MODE: 'true' }).DEMO_MODE).toBe(true);
    expect(parseEnv({ ...valid, DEMO_MODE: 'false' }).DEMO_MODE).toBe(false);
  });

  it('fails when DEMO_MODE is not a boolean', () => {
    expect(() => parseEnv({ ...valid, DEMO_MODE: 'maybe' })).toThrow(/DEMO_MODE/);
  });
});
