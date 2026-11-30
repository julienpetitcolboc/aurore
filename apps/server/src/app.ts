import type { HealthCheck } from '@fitness-coach/shared';
import { Hono } from 'hono';

export const app = new Hono();

app.get('/api/health', (c) => c.json<HealthCheck>({ status: 'ok' }));
