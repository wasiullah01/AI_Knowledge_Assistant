import { BadRequestException } from '@nestjs/common';
import { parseLoginInput, parseSignupInput } from './auth.dto.js';

describe('auth request parsing', () => {
  it('normalizes email and trims the signup name', () => {
    expect(
      parseSignupInput({
        name: ' Taylor ',
        email: ' TAYLOR@example.com ',
        password: 'a-strong-password',
      }),
    ).toEqual({
      name: 'Taylor',
      email: 'taylor@example.com',
      password: 'a-strong-password',
    });
  });

  it('rejects passwords that bcrypt would truncate', () => {
    expect(() =>
      parseSignupInput({
        name: 'Taylor',
        email: 'taylor@example.com',
        password: 'x'.repeat(73),
      }),
    ).toThrow(BadRequestException);
  });

  it('allows an existing shorter password at login while requiring it', () => {
    expect(
      parseLoginInput({
        email: 'taylor@example.com',
        password: 'short',
      }),
    ).toEqual({
      email: 'taylor@example.com',
      password: 'short',
    });
    expect(() =>
      parseLoginInput({
        email: 'taylor@example.com',
        password: '',
      }),
    ).toThrow(BadRequestException);
  });
});
