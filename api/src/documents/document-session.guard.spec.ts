import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { AuthService } from '../auth/auth.service.js';
import type { AuthenticatedDocumentRequest } from './document-session.guard.js';
import { DocumentSessionGuard } from './document-session.guard.js';

function createContext(cookie?: string) {
  const request = {
    headers: { cookie },
  } as AuthenticatedDocumentRequest;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as ExecutionContext;
  return { context, request };
}

describe('DocumentSessionGuard', () => {
  const authService = {
    getSessionUser: vi.fn(),
  };
  const guard = new DocumentSessionGuard(authService as unknown as AuthService);

  beforeEach(() => {
    authService.getSessionUser.mockReset().mockResolvedValue({
      id: 'verified-user-id',
      name: 'Taylor',
      email: 'taylor@example.com',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });

  it('gets the owner ID from the user returned by verified JWT lookup', async () => {
    const { context, request } = createContext(
      'docutrace_session=signed-token',
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);

    expect(authService.getSessionUser).toHaveBeenCalledWith('signed-token');
    expect(request.authenticatedUserId).toBe('verified-user-id');
  });

  it('rejects requests without the session cookie', async () => {
    const { context } = createContext();

    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(authService.getSessionUser).not.toHaveBeenCalled();
  });
});
