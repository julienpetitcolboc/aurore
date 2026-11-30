import type { HealthCheck } from '@aurore/shared';
import { Hono } from 'hono';

export const healthRoutes = new Hono();

healthRoutes.get('/api/health', (c) => c.json<HealthCheck>({ status: 'ok' }));
