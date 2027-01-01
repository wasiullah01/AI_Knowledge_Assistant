import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from '../auth/auth.service.js';
import { readSessionCookie } from '../auth/session-cookie.js';

export type AuthenticatedDocumentRequest = Request & {
  authenticatedUserId: string;
};

@Injectable()
export class DocumentSessionGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedDocumentRequest>();
    const token = readSessionCookie(request.headers.cookie);
    const user = await this.authService.getSessionUser(token);
    request.authenticatedUserId = user.id;
    return true;
  }
}
