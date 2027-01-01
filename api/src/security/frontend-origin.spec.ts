import {
  getFrontendCorsOptions,
  getFrontendOrigin,
} from './frontend-origin.js';

describe('getFrontendOrigin', () => {
  it('returns the configured frontend origin without a trailing slash', () => {
    expect(getFrontendOrigin('http://localhost:3000/')).toBe(
      'http://localhost:3000',
    );
  });

  it('rejects wildcard and URL values that are not a frontend origin', () => {
    expect(() => getFrontendOrigin('*')).toThrow();
    expect(() => getFrontendOrigin('http://localhost:3000/app')).toThrow();
    expect(() => getFrontendOrigin('ftp://localhost:3000')).toThrow();
  });

  it('configures credentialed CORS for exactly the frontend origin', () => {
    vi.stubEnv('FRONTEND_URL', 'http://localhost:3000/');
    expect(getFrontendCorsOptions()).toEqual({
      origin: 'http://localhost:3000',
      credentials: true,
    });
    vi.unstubAllEnvs();
  });
});
