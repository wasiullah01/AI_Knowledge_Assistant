import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { QueryResultRow } from 'pg';
import * as bcrypt from 'bcrypt';
import { DatabaseService } from '../database/database.service.js';
import type { LoginInput, SignupInput } from './auth.dto.js';

type UserRow = QueryResultRow & {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: Date;
};

type SessionUserRow = Pick<UserRow, 'id' | 'name' | 'email' | 'created_at'> &
  QueryResultRow;

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

type AuthResult = {
  user: PublicUser;
  accessToken: string;
};

function toPublicUser(user: SessionUserRow): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.created_at.toISOString(),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505'
  );
}

@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async signup(input: SignupInput): Promise<AuthResult> {
    const passwordHash = await bcrypt.hash(input.password, 12);

    let user: UserRow | undefined;
    try {
      const result = await this.database.pool.query<UserRow>(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id::text AS id, name, email, password_hash, created_at`,
        [input.name, input.email, passwordHash],
      );
      user = result.rows[0];
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }

    if (!user) {
      throw new Error('Database did not return the created user');
    }

    return {
      user: toPublicUser(user),
      accessToken: await this.createAccessToken(user),
    };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const result = await this.database.pool.query<UserRow>(
      `SELECT id::text AS id, name, email, password_hash, created_at
       FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [input.email],
    );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(input.password, user.password_hash))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return {
      user: toPublicUser(user),
      accessToken: await this.createAccessToken(user),
    };
  }

  async getSessionUser(token: string): Promise<PublicUser> {
    let payload: { sub?: string };
    try {
      payload = await this.jwtService.verifyAsync<{ sub?: string }>(token);
    } catch {
      throw new UnauthorizedException('Your session is invalid or has expired');
    }

    if (!payload.sub) {
      throw new UnauthorizedException('Your session is invalid or has expired');
    }

    const result = await this.database.pool.query<SessionUserRow>(
      `SELECT id::text AS id, name, email, created_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [payload.sub],
    );
    const user = result.rows[0];

    if (!user) {
      throw new UnauthorizedException('Your session is invalid or has expired');
    }

    return toPublicUser(user);
  }

  private createAccessToken(user: UserRow) {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });
  }
}
