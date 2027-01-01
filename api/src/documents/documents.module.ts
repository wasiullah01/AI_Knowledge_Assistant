import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { DocumentsController } from './documents.controller.js';
import { DocumentsService } from './documents.service.js';
import { DocumentSessionGuard } from './document-session.guard.js';
import { UploadErrorInterceptor } from './upload-error.interceptor.js';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [DocumentsController],
  providers: [DocumentsService, DocumentSessionGuard, UploadErrorInterceptor],
})
export class DocumentsModule {}
