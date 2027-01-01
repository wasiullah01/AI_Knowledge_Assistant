import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { randomUUID } from 'node:crypto';
import { access, mkdir, unlink, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseService } from '../database/database.service.js';
import {
  validateDocumentFile,
  type UploadedDocumentFile,
} from './document-file.js';

type DocumentStatus = 'pending' | 'processing' | 'ready' | 'failed';

type DocumentRow = QueryResultRow & {
  id: string;
  user_id: string;
  original_filename: string;
  storage_path: string;
  content_type: string | null;
  file_size_bytes: string | number;
  status: DocumentStatus;
  failure_reason: string | null;
  created_at: Date;
  updated_at: Date;
};

export type DocumentRecord = {
  id: string;
  originalFilename: string;
  contentType: string;
  fileSizeBytes: number;
  status: DocumentStatus;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
};

const DOCUMENT_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STORED_FILENAME_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(pdf|txt)$/i;

function toDocumentRecord(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    originalFilename: row.original_filename,
    contentType: row.content_type ?? 'application/octet-stream',
    fileSizeBytes: Number(row.file_size_bytes),
    status: row.status,
    failureReason: row.failure_reason,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function assertDocumentId(id: string) {
  if (!DOCUMENT_ID_PATTERN.test(id)) {
    throw new NotFoundException('Document not found');
  }
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);
  private readonly storageDirectory = resolve(
    process.env.DOCUMENT_STORAGE_PATH || 'uploads',
  );

  constructor(private readonly database: DatabaseService) {}

  async upload(
    userId: string,
    file: UploadedDocumentFile | undefined,
  ): Promise<DocumentRecord> {
    const validated = validateDocumentFile(file);
    if (!file) {
      throw new Error('Validated upload unexpectedly has no file');
    }

    const id = randomUUID();
    const storageFilename = `${id}.${validated.extension}`;
    const storagePath = join(this.storageDirectory, storageFilename);
    await mkdir(this.storageDirectory, { recursive: true });

    try {
      await writeFile(storagePath, file.buffer, { flag: 'wx' });
    } catch (error) {
      await this.removePartialFile(storagePath, error);
      throw error;
    }

    try {
      const result = await this.database.pool.query<DocumentRow>(
        `INSERT INTO documents (
           id, user_id, original_filename, storage_path, content_type,
           file_size_bytes, status
         )
         VALUES ($1, $2, $3, $4, $5, $6, 'pending')
         RETURNING id::text AS id, user_id::text AS user_id,
                   original_filename, storage_path, content_type,
                   file_size_bytes, status, failure_reason, created_at, updated_at`,
        [
          id,
          userId,
          validated.originalFilename,
          storageFilename,
          validated.contentType,
          file.size,
        ],
      );

      const document = result.rows[0];
      if (!document) {
        throw new Error('Database did not return the created document');
      }

      return toDocumentRecord(document);
    } catch (error) {
      await this.removePartialFile(storagePath, error);
      throw error;
    }
  }

  async listForUser(userId: string): Promise<DocumentRecord[]> {
    const result = await this.database.pool.query<DocumentRow>(
      `SELECT id::text AS id, user_id::text AS user_id,
              original_filename, storage_path, content_type, file_size_bytes,
              status, failure_reason, created_at, updated_at
       FROM documents
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId],
    );

    return result.rows.map(toDocumentRecord);
  }

  async getForUser(userId: string, id: string): Promise<DocumentRecord> {
    assertDocumentId(id);
    const result = await this.database.pool.query<DocumentRow>(
      `SELECT id::text AS id, user_id::text AS user_id,
              original_filename, storage_path, content_type, file_size_bytes,
              status, failure_reason, created_at, updated_at
       FROM documents
       WHERE id = $1 AND user_id = $2
       LIMIT 1`,
      [id, userId],
    );
    const document = result.rows[0];

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    return toDocumentRecord(document);
  }

  async getFileForUser(userId: string, id: string) {
    assertDocumentId(id);
    const result = await this.database.pool.query<DocumentRow>(
      `SELECT id::text AS id, user_id::text AS user_id,
              original_filename, storage_path, content_type, file_size_bytes,
              status, failure_reason, created_at, updated_at
       FROM documents
       WHERE id = $1 AND user_id = $2
       LIMIT 1`,
      [id, userId],
    );
    const document = result.rows[0];

    if (!document) {
      throw new NotFoundException('Document not found');
    }

    const storagePath = this.getSafeStoragePath(document.storage_path);
    try {
      await access(storagePath, constants.R_OK);
    } catch (error) {
      if (this.isMissingFile(error)) {
        throw new NotFoundException('The stored document file is unavailable');
      }
      throw error;
    }

    return {
      record: toDocumentRecord(document),
      storagePath,
    };
  }

  async deleteForUser(userId: string, id: string): Promise<void> {
    assertDocumentId(id);
    const client = await this.database.pool.connect();

    try {
      await client.query('BEGIN');
      const result = await client.query<Pick<DocumentRow, 'storage_path'>>(
        `SELECT storage_path
         FROM documents
         WHERE id = $1 AND user_id = $2
         FOR UPDATE`,
        [id, userId],
      );
      const document = result.rows[0];

      if (!document) {
        throw new NotFoundException('Document not found');
      }

      await this.removeStoredFile(
        this.getSafeStoragePath(document.storage_path),
      );
      await client.query(
        'DELETE FROM documents WHERE id = $1 AND user_id = $2',
        [id, userId],
      );
      await client.query('COMMIT');
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          'Document deletion and rollback both failed',
        );
      }
      throw error;
    } finally {
      client.release();
    }
  }

  private getSafeStoragePath(storageFilename: string) {
    if (!STORED_FILENAME_PATTERN.test(storageFilename)) {
      throw new Error('Document record has an invalid storage key');
    }

    return join(this.storageDirectory, storageFilename);
  }

  private async removeStoredFile(storagePath: string) {
    try {
      await unlink(storagePath);
    } catch (error) {
      if (!this.isMissingFile(error)) {
        throw error;
      }
    }
  }

  private async removePartialFile(storagePath: string, originalError: unknown) {
    try {
      await this.removeStoredFile(storagePath);
    } catch (cleanupError) {
      this.logger.error(
        'Could not clean up an incomplete document file',
        cleanupError instanceof Error ? cleanupError.stack : undefined,
      );
      throw new AggregateError(
        [originalError, cleanupError],
        'Document operation failed and file cleanup also failed',
      );
    }
  }

  private isMissingFile(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    );
  }
}
