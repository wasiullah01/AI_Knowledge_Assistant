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

describe('AuthService', () => {
  let service: AuthService;
  let module: TestingModule;
  const query = vi.fn();
  const jwtService = {
    signAsync: vi.fn(async () => 'signed-session'),
    verifyAsync: vi.fn(async () => ({ sub: 'user-id' })),
  };
  const testDatabase = { pool: { query } };

  beforeEach(async () => {
    query.mockReset();
    jwtService.signAsync.mockClear();
    jwtService.verifyAsync.mockClear();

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

  it('hashes signup passwords and returns only public user data', async () => {
    const user: TestUser = {
      id: 'user-id',
      name: 'Taylor',
      email: 'taylor@example.com',
      password_hash: 'stored-hash',
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    };
    query.mockResolvedValueOnce({ rows: [user] });

    const result = await service.signup({
      name: 'Taylor',
      email: 'taylor@example.com',
      password: 'a-strong-password',
    });

    const insertedHash = query.mock.calls[0]?.[1]?.[2];
    expect(typeof insertedHash).toBe('string');
    if (typeof insertedHash !== 'string') {
      throw new Error('Expected the database insert to receive a password hash');
    }

    expect(await bcrypt.compare('a-strong-password', insertedHash)).toBe(true);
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
  });

  it('returns a conflict when the database enforces a duplicate email', async () => {
    query.mockRejectedValueOnce(
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );

    await expect(
      service.signup({
        name: 'Taylor',
        email: 'taylor@example.com',
        password: 'a-strong-password',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects login when the password does not match', async () => {
    const passwordHash = await bcrypt.hash('correct-password', 4);
    query.mockResolvedValueOnce({
      rows: [
        {
          id: 'user-id',
          name: 'Taylor',
          email: 'taylor@example.com',
          password_hash: passwordHash,
          created_at: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
    });

    await expect(
      service.login({
        email: 'taylor@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwtService.signAsync).not.toHaveBeenCalled();
  });

  it('loads the signed-in user from the verified session subject', async () => {
    query.mockResolvedValueOnce({
      rows: [
        {
          id: 'user-id',
          name: 'Taylor',
          email: 'taylor@example.com',
          created_at: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
    });

    await expect(service.getSessionUser('signed-session')).resolves.toEqual({
      id: 'user-id',
      name: 'Taylor',
      email: 'taylor@example.com',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
  });
});
