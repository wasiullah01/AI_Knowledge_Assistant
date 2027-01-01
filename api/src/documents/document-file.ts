import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { basename, extname } from 'node:path';

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_FILENAME_LENGTH = 255;

export type UploadedDocumentFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

export type ValidatedDocumentFile = {
  originalFilename: string;
  extension: 'pdf' | 'txt';
  contentType: 'application/pdf' | 'text/plain';
};

export function validateDocumentFile(
  file: UploadedDocumentFile | undefined,
): ValidatedDocumentFile {
  if (!file) {
    throw new BadRequestException('Choose a PDF or TXT file to upload.');
  }

  if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
    throw new PayloadTooLargeException('Files must be 10 MB or smaller.');
  }

  let safeFilename = '';
  for (const character of basename(file.originalname.replace(/\\/g, '/'))) {
    const codePoint = character.charCodeAt(0);
    safeFilename += codePoint <= 0x1f || codePoint === 0x7f ? ' ' : character;
  }
  const filename = safeFilename.trim().slice(0, MAX_FILENAME_LENGTH);
  const extension = extname(filename).slice(1).toLowerCase();

  if (!filename || (extension !== 'pdf' && extension !== 'txt')) {
    throw new BadRequestException('Only PDF and TXT files are supported.');
  }

  if (extension === 'pdf') {
    if (
      !file.buffer.subarray(0, 5).equals(Buffer.from('%PDF-')) ||
      !['application/pdf', 'application/octet-stream'].includes(file.mimetype)
    ) {
      throw new BadRequestException('The uploaded file is not a valid PDF.');
    }

    return {
      originalFilename: filename,
      extension,
      contentType: 'application/pdf',
    };
  }

  if (
    !['text/plain', 'application/octet-stream'].includes(file.mimetype) ||
    file.buffer.includes(0)
  ) {
    throw new BadRequestException('The uploaded file is not a valid TXT file.');
  }

  try {
    new TextDecoder('utf-8', { fatal: true }).decode(file.buffer);
  } catch {
    throw new BadRequestException('TXT files must use UTF-8 text.');
  }

  return {
    originalFilename: filename,
    extension,
    contentType: 'text/plain',
  };
}
