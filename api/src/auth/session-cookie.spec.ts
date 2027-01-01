import type { Response } from 'express';
import {
  clearSessionCookie,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  setSessionCookie,
} from './session-cookie.js';

describe('session cookie', () => {
  const cookie = vi.fn();
  const clearCookie = vi.fn();
  const response = {
    cookie,
    clearCookie,
  } as unknown as Response;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uses matching seven-day JWT and HttpOnly cookie lifetimes', () => {
    vi.stubEnv('NODE_ENV', 'development');

    setSessionCookie(response, 'signed-jwt');

    expect(SESSION_TTL_SECONDS).toBe(7 * 24 * 60 * 60);
    expect(cookie).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      'signed-jwt',
      expect.objectContaining({
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
        maxAge: SESSION_TTL_SECONDS * 1000,
      }),
    );
  });

  it('marks the cookie Secure in production and clears it with matching options', () => {
    vi.stubEnv('NODE_ENV', 'production');

    setSessionCookie(response, 'signed-jwt');
    clearSessionCookie(response);

    expect(cookie).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      'signed-jwt',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
      }),
    );
    expect(clearCookie).toHaveBeenCalledWith(
      SESSION_COOKIE_NAME,
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
      }),
    );
  });
});
