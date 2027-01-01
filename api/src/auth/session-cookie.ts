import type { Response } from 'express';
import { UnauthorizedException } from '@nestjs/common';

export const SESSION_COOKIE_NAME = 'docutrace_session';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const SESSION_MAX_AGE = SESSION_TTL_SECONDS * 1000;

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
  };
}

export function setSessionCookie(response: Response, token: string) {
  response.cookie(SESSION_COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: SESSION_MAX_AGE,
  });
}

export function clearSessionCookie(response: Response) {
  response.clearCookie(SESSION_COOKIE_NAME, cookieOptions());
}

export function readSessionCookie(cookieHeader?: string): string {
  const sessionCookie = cookieHeader
    ?.split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${SESSION_COOKIE_NAME}=`));

  const token = sessionCookie?.slice(SESSION_COOKIE_NAME.length + 1);
  if (!token) {
    throw new UnauthorizedException('Sign in to continue');
  }

  return token;
}
