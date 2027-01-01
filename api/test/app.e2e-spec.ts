import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('blocks unsafe requests without the configured frontend Origin', () => {
    return request(app.getHttpServer())
      .post('/auth/logout')
      .expect(403)
      .expect({
        message: 'Request origin is not allowed',
        error: 'Forbidden',
        statusCode: 403,
      });
  });

  it('accepts unsafe requests from the configured frontend Origin', () => {
    return request(app.getHttpServer())
      .post('/auth/logout')
      .set('Origin', process.env.FRONTEND_URL ?? 'http://localhost:3000')
      .expect(201)
      .expect({ success: true });
  });

  it('requires an authenticated session to access documents', () => {
    return request(app.getHttpServer()).get('/documents').expect(401);
  });

  afterEach(async () => {
    await app.close();
  });
});
