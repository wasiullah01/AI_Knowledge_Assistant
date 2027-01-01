import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';

describe('AuthController', () => {
  let app: INestApplication<App>;
  const user = {
    id: 'user-id',
    name: 'Taylor',
    email: 'taylor@example.com',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
  const authService = {
    signup: vi.fn(),
    login: vi.fn(),
    getSessionUser: vi.fn(),
  };

  beforeEach(async () => {
    authService.signup.mockReset().mockResolvedValue({
      user,
      accessToken: 'signed-session',
    });
    authService.login.mockReset().mockResolvedValue({
      user,
      accessToken: 'signed-session',
    });
    authService.getSessionUser.mockReset().mockResolvedValue(user);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authService }],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('creates an account and sets an HttpOnly session cookie immediately', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/signup')
      .send({
        name: 'Taylor',
        email: 'taylor@example.com',
        password: 'a-strong-password',
        confirmPassword: 'a-strong-password',
      })
      .expect(201);

    expect(authService.signup).toHaveBeenCalledWith({
      name: 'Taylor',
      email: 'taylor@example.com',
      password: 'a-strong-password',
    });
    expect(response.body).toEqual({ user });
    expect(response.body).not.toHaveProperty('accessToken');
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(response.headers['set-cookie'][0]).toContain(
      'docutrace_session=signed-session',
    );
  });

  it('sets a session cookie after password login', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'taylor@example.com', password: 'a-strong-password' })
      .expect(201);

    expect(response.body).toEqual({ user });
    expect(response.body).not.toHaveProperty('accessToken');
    expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
  });

  it('reads the session cookie for the current-user endpoint', async () => {
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', 'docutrace_session=signed-session')
      .expect(200)
      .expect({ user });

    expect(authService.getSessionUser).toHaveBeenCalledWith('signed-session');
  });

  it('rejects invalid signup data before calling the service', async () => {
    await request(app.getHttpServer())
      .post('/auth/signup')
      .send({ name: 'Taylor', email: 'not-an-email', password: 'short' })
      .expect(400);

    expect(authService.signup).not.toHaveBeenCalled();
  });
});
