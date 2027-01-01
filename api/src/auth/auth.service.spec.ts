import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { DatabaseService } from '../database/database.service.js';
import { AuthService } from './auth.service.js';

type TestUser = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: Date;
};

function readString(value: unknown) {
  if (typeof value !== 'string') {
    throw new Error('Expected a string query parameter');
  }
  return value;
}

describe('AuthService', () => {
  let service: AuthService;
  let module: TestingModule;
  let users: TestUser[];

  const poolQuery = vi.fn();
  const jwtService = {
    signAsync: vi.fn(async () => 'signed-session'),
    verifyAsync: vi.fn(async () => ({
      sub: 'user-id' as string | undefined,
    })),
  };
  const testDatabase = { pool: { query: poolQuery } };

  beforeEach(async () => {
    users = [];
    jwtService.signAsync.mockClear();
    jwtService.verifyAsync.mockClear();
    poolQuery
      .mockReset()
      .mockImplementation(async (sql: string, values: unknown[] = []) => {
        const value = readString(values[0]);

        if (sql.includes('INSERT INTO users')) {
          if (users.some((candidate) => candidate.email === values[1])) {
            throw Object.assign(new Error('duplicate key'), { code: '23505' });
          }
          const user = {
            id: 'user-id',
            name: value,
            email: readString(values[1]),
            password_hash: readString(values[2]),
            created_at: new Date('2026-01-01T00:00:00.000Z'),
          };
          users.push(user);
          return { rows: [user] };
        }

        if (sql.includes('FROM users')) {
          const user = users.find((candidate) =>
            sql.includes('WHERE id = $1')
              ? candidate.id === value
              : candidate.email === value,
          );
          return { rows: user ? [user] : [] };
        }

        throw new Error(`Unexpected query: ${sql}`);
      });

    module = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: DatabaseService, useValue: testDatabase },
        { provide: JwtService, useValue: jwtService },
      ],
    }).compile();

    service = module.get(AuthService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('creates an account immediately, hashes the password, and returns a session', async () => {
    const result = await service.signup({
      name: 'Taylor',
      email: 'taylor@example.com',
      password: 'a-strong-password',
    });

    expect(
      await bcrypt.compare('a-strong-password', users[0]!.password_hash),
    ).toBe(true);
    expect(result).toEqual({
      user: {
        id: 'user-id',
        name: 'Taylor',
        email: 'taylor@example.com',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      accessToken: 'signed-session',
    });
    expect(result.user).not.toHaveProperty('password_hash');
    expect(poolQuery).toHaveBeenCalledWith(
      expect.stringContaining('VALUES ($1, $2, $3)'),
      ['Taylor', 'taylor@example.com', users[0]!.password_hash],
    );
  });

  it('rejects duplicate email addresses', async () => {
    users.push({
      id: 'existing-id',
      name: 'Taylor',
      email: 'taylor@example.com',
      password_hash: 'existing-hash',
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(
      service.signup({
        name: 'Taylor',
        email: 'taylor@example.com',
        password: 'a-strong-password',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects login when the password does not match', async () => {
    users.push({
      id: 'user-id',
      name: 'Taylor',
      email: 'taylor@example.com',
      password_hash: await bcrypt.hash('correct-password', 4),
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(
      service.login({
        email: 'taylor@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('loads the account ID only from the verified JWT subject', async () => {
    users.push({
      id: 'user-id',
      name: 'Taylor',
      email: 'taylor@example.com',
      password_hash: 'stored-hash',
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    });

    await expect(
      service.getSessionUser('signed-session'),
    ).resolves.toMatchObject({ id: 'user-id' });

    expect(jwtService.verifyAsync).toHaveBeenCalledWith('signed-session');
    expect(poolQuery).toHaveBeenCalledWith(
      expect.stringContaining('WHERE id = $1'),
      ['user-id'],
    );
  });

  it('rejects a JWT without a subject without querying an account', async () => {
    jwtService.verifyAsync.mockResolvedValueOnce({ sub: undefined });

    await expect(
      service.getSessionUser('signed-session'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(poolQuery).not.toHaveBeenCalled();
  });
});
