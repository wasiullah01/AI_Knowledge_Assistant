import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
} from '@nestjs/common';
import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import { catchError, throwError } from 'rxjs';

type MulterErrorLike = {
  name?: unknown;
  code?: unknown;
};

@Injectable()
export class UploadErrorInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      catchError((error: unknown) => {
        if (
          typeof error === 'object' &&
          error !== null &&
          (error as MulterErrorLike).name === 'MulterError'
        ) {
          if ((error as MulterErrorLike).code === 'LIMIT_FILE_SIZE') {
            return throwError(
              () =>
                new PayloadTooLargeException('Files must be 10 MB or smaller.'),
            );
          }

          return throwError(
            () =>
              new BadRequestException(
                'Upload one file using the "file" field.',
              ),
          );
        }

        return throwError(() => error);
      }),
    );
  }
}
