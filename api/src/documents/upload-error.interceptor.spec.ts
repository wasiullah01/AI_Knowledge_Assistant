import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { lastValueFrom, throwError } from 'rxjs';
import { UploadErrorInterceptor } from './upload-error.interceptor.js';

describe('UploadErrorInterceptor', () => {
  const interceptor = new UploadErrorInterceptor();
  const context = {} as never;

  it('converts multer size-limit errors into HTTP 413', async () => {
    const error = Object.assign(new Error('file too large'), {
      name: 'MulterError',
      code: 'LIMIT_FILE_SIZE',
    });

    await expect(
      lastValueFrom(
        interceptor.intercept(context, {
          handle: () => throwError(() => error),
        }),
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
  });

  it('converts other multer errors into a client-safe HTTP 400', async () => {
    const error = Object.assign(new Error('unexpected field'), {
      name: 'MulterError',
      code: 'LIMIT_UNEXPECTED_FILE',
    });

    await expect(
      lastValueFrom(
        interceptor.intercept(context, {
          handle: () => throwError(() => error),
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
