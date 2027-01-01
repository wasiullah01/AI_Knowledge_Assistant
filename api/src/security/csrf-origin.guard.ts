import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { getFrontendOrigin } from './frontend-origin.js';

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    if (!['POST', 'DELETE'].includes(request.method.toUpperCase())) {
      return true;
    }

    if (request.headers.origin !== getFrontendOrigin()) {
      throw new ForbiddenException('Request origin is not allowed');
    }

    return true;
  }
}
