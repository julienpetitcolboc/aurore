import type { MiddlewareHandler } from 'hono';

/** Paths that stay public: the health checks are the only exception to the bearer token. */
const PUBLIC_PATHS = new Set(['/health', '/api/health']);

/**
 * Requires `Authorization: Bearer <AURORE_AUTH_TOKEN>` everywhere except the health paths.
 * The token is read on every request and the check fails closed when it is not configured.
 */
export const requireBearerToken: MiddlewareHandler = async (c, next) => {
  if (PUBLIC_PATHS.has(c.req.path)) return next();

  const header = c.req.header('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim() ?? '';
  const expected = process.env.AURORE_AUTH_TOKEN;

  if (!expected || !token || token !== expected) {
    return c.json({ error: 'unauthorized' }, 401);
  }

  return next();
};
