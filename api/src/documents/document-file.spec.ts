import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import {
  MAX_DOCUMENT_SIZE_BYTES,
  validateDocumentFile,
} from './document-file.js';

describe('validateDocumentFile', () => {
  it('accepts a PDF only when its extension and signature are valid', () => {
    expect(
      validateDocumentFile({
        originalname: 'notes.PDF',
        mimetype: 'application/pdf',
        size: 5,
        buffer: Buffer.from('%PDF-'),
      }),
    ).toMatchObject({
      originalFilename: 'notes.PDF',
      extension: 'pdf',
      contentType: 'application/pdf',
    });

    expect(() =>
      validateDocumentFile({
        originalname: 'notes.pdf',
        mimetype: 'application/pdf',
        size: 5,
        buffer: Buffer.from('not a pdf'),
      }),
    ).toThrow(BadRequestException);
  });

  it('accepts valid UTF-8 TXT files and rejects unsupported extensions', () => {
    expect(
      validateDocumentFile({
        originalname: 'notes.txt',
        mimetype: 'text/plain',
        size: 5,
        buffer: Buffer.from('Hello'),
      }),
    ).toMatchObject({
      extension: 'txt',
      contentType: 'text/plain',
    });

    expect(() =>
      validateDocumentFile({
        originalname: 'notes.exe',
        mimetype: 'application/octet-stream',
        size: 1,
        buffer: Buffer.from('x'),
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid text encoding and files larger than 10 MB', () => {
    expect(() =>
      validateDocumentFile({
        originalname: 'notes.txt',
        mimetype: 'text/plain',
        size: 1,
        buffer: Buffer.from([0xff]),
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      validateDocumentFile({
        originalname: 'large.txt',
        mimetype: 'text/plain',
        size: MAX_DOCUMENT_SIZE_BYTES + 1,
        buffer: Buffer.alloc(0),
      }),
    ).toThrow(PayloadTooLargeException);
  });

  it('rejects missing file input', () => {
    expect(() => validateDocumentFile(undefined)).toThrow(BadRequestException);
  });
});
