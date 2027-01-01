import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { createReadStream } from 'node:fs';
import { DocumentsService } from './documents.service.js';
import { DocumentSessionGuard } from './document-session.guard.js';
import type { AuthenticatedDocumentRequest } from './document-session.guard.js';
import {
  MAX_DOCUMENT_SIZE_BYTES,
  type UploadedDocumentFile,
} from './document-file.js';
import { UploadErrorInterceptor } from './upload-error.interceptor.js';

function makeDisposition(filename: string, kind: 'inline' | 'attachment') {
  const fallback = filename
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\;]/g, '_');
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${kind}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

@Controller('documents')
@UseGuards(DocumentSessionGuard)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post()
  @UseInterceptors(
    UploadErrorInterceptor,
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_DOCUMENT_SIZE_BYTES,
        files: 1,
      },
    }),
  )
  async upload(
    @Req() request: AuthenticatedDocumentRequest,
    @UploadedFile() file: UploadedDocumentFile | undefined,
  ) {
    const document = await this.documentsService.upload(
      request.authenticatedUserId,
      file,
    );
    return { document };
  }

  @Get()
  async list(@Req() request: AuthenticatedDocumentRequest) {
    return {
      documents: await this.documentsService.listForUser(
        request.authenticatedUserId,
      ),
    };
  }

  @Get(':id/file')
  async getFile(
    @Req() request: AuthenticatedDocumentRequest,
    @Param('id') id: string,
    @Query('download') downloadQuery: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { record, storagePath } = await this.documentsService.getFileForUser(
      request.authenticatedUserId,
      id,
    );
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const disposition = makeDisposition(
      record.originalFilename,
      downloadQuery === 'true' ? 'attachment' : 'inline',
    );

    return new StreamableFile(createReadStream(storagePath), {
      type: record.contentType,
      disposition,
    });
  }

  @Get(':id')
  async get(
    @Req() request: AuthenticatedDocumentRequest,
    @Param('id') id: string,
  ) {
    return {
      document: await this.documentsService.getForUser(
        request.authenticatedUserId,
        id,
      ),
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @Req() request: AuthenticatedDocumentRequest,
    @Param('id') id: string,
  ) {
    await this.documentsService.deleteForUser(request.authenticatedUserId, id);
  }
}
