import { BadRequestException } from '@nestjs/common';

export type SignupInput = {
  name: string;
  email: string;
  password: string;
};

export type LoginInput = {
  email: string;
  password: string;
};

function readObject(value: unknown): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException('Request body must be an object');
  }

  return value as Record<string, unknown>;
}

function readEmail(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.trim().length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  ) {
    throw new BadRequestException('Enter a valid email address');
  }

  return value.trim().toLowerCase();
}

function readPassword(value: unknown, minimumLength: number): string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    (minimumLength > 0 && value.length < minimumLength) ||
    Buffer.byteLength(value, 'utf8') > 72
  ) {
    throw new BadRequestException(
      minimumLength === 0
        ? 'Password is required and must be at most 72 bytes'
        : 'Password must be at least 8 characters and at most 72 bytes',
    );
  }

  return value;
}

export function parseSignupInput(value: unknown): SignupInput {
  const body = readObject(value);
  const name = body.name;

  if (
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    name.trim().length > 100
  ) {
    throw new BadRequestException(
      'Name is required and must be at most 100 characters',
    );
  }

  return {
    name: name.trim(),
    email: readEmail(body.email),
    password: readPassword(body.password, 8),
  };
}

export function parseLoginInput(value: unknown): LoginInput {
  const body = readObject(value);

  return {
    email: readEmail(body.email),
    password: readPassword(body.password, 0),
  };
}
