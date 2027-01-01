import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { CsrfOriginGuard } from './csrf-origin.guard.js';

function createContext(method: string, origin?: string): ExecutionContext {
  const request = {
    method,
    headers: { origin },
  } as Request;

  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as ExecutionContext;
}

describe('CsrfOriginGuard', () => {
  const guard = new CsrfOriginGuard();

  beforeEach(() => {
    vi.stubEnv('FRONTEND_URL', 'http://localhost:3000');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(['POST', 'DELETE'])(
    'allows %s only from the configured frontend origin',
    (method) => {
      expect(
        guard.canActivate(createContext(method, 'http://localhost:3000')),
      ).toBe(true);
      expect(() => guard.canActivate(createContext(method))).toThrow(
        ForbiddenException,
      );
      expect(() =>
        guard.canActivate(createContext(method, 'https://attacker.example')),
      ).toThrow(ForbiddenException);
    },
  );

  it('does not require an Origin header for safe methods', () => {
    expect(guard.canActivate(createContext('GET'))).toBe(true);
  });
});
