import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { parseLoginInput, parseSignupInput } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from './session-cookie.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  async signup(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.signup(parseSignupInput(body));
    setSessionCookie(response, result.accessToken);
    return { user: result.user };
  }

  @Post('login')
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.authService.login(parseLoginInput(body));
    setSessionCookie(response, result.accessToken);
    return { user: result.user };
  }

  @Get('me')
  async me(@Headers('cookie') cookieHeader?: string) {
    const token = readSessionCookie(cookieHeader);
    return { user: await this.authService.getSessionUser(token) };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) response: Response) {
    clearSessionCookie(response);
    return { success: true };
  }
}
