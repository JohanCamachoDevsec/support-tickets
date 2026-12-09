import { describe, expect, it } from 'vitest';
import { parseEnv } from '../src/config/env.js';

describe('parseEnv', () => {
  it('fails with a clear error when JWT_SECRET is missing', () => {
    expect(() => parseEnv({})).toThrow(/JWT_SECRET es obligatorio/);
  });

  it('fails when JWT_SECRET is blank', () => {
    expect(() => parseEnv({ JWT_SECRET: '   ' })).toThrow(/JWT_SECRET no puede estar vacío/);
  });

  it('returns the validated values', () => {
    expect(parseEnv({ JWT_SECRET: 'a-real-secret' })).toEqual({ JWT_SECRET: 'a-real-secret' });
  });
});
