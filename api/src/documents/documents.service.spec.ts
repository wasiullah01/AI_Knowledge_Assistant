import { NotFoundException } from '@nestjs/common';
import type { DatabaseService } from '../database/database.service.js';
import { DocumentsService } from './documents.service.js';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DOCUMENT_ID = '123e4567-e89b-42d3-a456-426614174000';
const OWNER_ID = '223e4567-e89b-42d3-a456-426614174000';

describe('DocumentsService', () => {
  let storageDirectory: string;
  let service: DocumentsService;
  const poolQuery = vi.fn();
  const transactionQuery = vi.fn();
  const release = vi.fn();
  const database = {
    pool: {
      query: poolQuery,
      connect: vi.fn(async () => ({ query: transactionQuery, release })),
    },
  };

  beforeEach(async () => {
    storageDirectory = await mkdtemp(join(tmpdir(), 'docutrace-documents-'));
    vi.stubEnv('DOCUMENT_STORAGE_PATH', storageDirectory);
    poolQuery.mockReset();
    transactionQuery.mockReset();
    release.mockClear();
    service = new DocumentsService(database as unknown as DatabaseService);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(storageDirectory, { recursive: true, force: true });
  });

  it('writes the file before inserting a pending document record', async () => {
    const contents = Buffer.from('private notes');
    poolQuery.mockImplementationOnce(
      async (_sql: string, values: unknown[]) => {
        const savedFile = await readFile(
          join(storageDirectory, String(values[3])),
        );
        expect(savedFile).toEqual(contents);
        return {
          rows: [
            {
              id: DOCUMENT_ID,
              user_id: OWNER_ID,
              original_filename: 'notes.txt',
              storage_path: values[3],
              content_type: 'text/plain',
              file_size_bytes: contents.length,
              status: 'pending',
              failure_reason: null,
              created_at: new Date('2026-01-01T00:00:00.000Z'),
              updated_at: new Date('2026-01-01T00:00:00.000Z'),
            },
          ],
        };
      },
    );

    const result = await service.upload(OWNER_ID, {
      originalname: 'notes.txt',
      mimetype: 'text/plain',
      size: contents.length,
      buffer: contents,
    });

    expect(result).toMatchObject({
      id: DOCUMENT_ID,
      originalFilename: 'notes.txt',
      status: 'pending',
    });
    expect(poolQuery.mock.calls[0]?.[1]).toEqual(
      expect.arrayContaining([OWNER_ID, 'notes.txt', 'text/plain']),
    );
  });

  it('scopes detail reads to the authenticated owner', async () => {
    poolQuery.mockResolvedValueOnce({ rows: [] });

    await expect(
      service.getForUser(OWNER_ID, DOCUMENT_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(poolQuery).toHaveBeenCalledWith(
      expect.stringContaining('WHERE id = $1 AND user_id = $2'),
      [DOCUMENT_ID, OWNER_ID],
    );
  });

  it('lists only records belonging to the authenticated owner', async () => {
    poolQuery.mockResolvedValueOnce({ rows: [] });

    await expect(service.listForUser(OWNER_ID)).resolves.toEqual([]);

    expect(poolQuery).toHaveBeenCalledWith(
      expect.stringContaining('WHERE user_id = $1'),
      [OWNER_ID],
    );
  });

  it('removes the stored file before deleting the owner-scoped record', async () => {
    const storedFilename = `${DOCUMENT_ID}.txt`;
    const storedPath = join(storageDirectory, storedFilename);
    await writeFile(storedPath, 'private');
    transactionQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ storage_path: storedFilename }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await service.deleteForUser(OWNER_ID, DOCUMENT_ID);

    await expect(readFile(storedPath)).rejects.toMatchObject({
      code: 'ENOENT',
    });
    expect(transactionQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('WHERE id = $1 AND user_id = $2'),
      [DOCUMENT_ID, OWNER_ID],
    );
    expect(transactionQuery).toHaveBeenNthCalledWith(
      3,
      'DELETE FROM documents WHERE id = $1 AND user_id = $2',
      [DOCUMENT_ID, OWNER_ID],
    );
    expect(release).toHaveBeenCalledOnce();
  });
});
