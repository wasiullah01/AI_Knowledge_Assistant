import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { getFrontendCorsOptions } from './security/frontend-origin.js';

async function bootstrap() {
  const jwtSecret = process.env.JWT_SECRET;
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be configured before starting the API');
  }
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET must be configured with at least 32 characters',
    );
  }
  const corsOptions = getFrontendCorsOptions();

  const app = await NestFactory.create(AppModule);
  app.enableCors(corsOptions);

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`API running on http://localhost:${port}`);
}
await bootstrap();
