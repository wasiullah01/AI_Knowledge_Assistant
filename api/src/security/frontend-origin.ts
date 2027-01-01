const DEFAULT_FRONTEND_URL = 'http://localhost:3000';

export function getFrontendOrigin(frontendUrl = process.env.FRONTEND_URL) {
  const configuredUrl = frontendUrl?.trim() || DEFAULT_FRONTEND_URL;
  let parsedUrl: URL;

  try {
    parsedUrl = new URL(configuredUrl);
  } catch {
    throw new Error('FRONTEND_URL must be a valid frontend origin.');
  }

  if (
    !['http:', 'https:'].includes(parsedUrl.protocol) ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.pathname !== '/' ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error(
      'FRONTEND_URL must be a single http or https origin without a path.',
    );
  }

  return parsedUrl.origin;
}

export function getFrontendCorsOptions() {
  return {
    origin: getFrontendOrigin(),
    credentials: true,
  };
}
