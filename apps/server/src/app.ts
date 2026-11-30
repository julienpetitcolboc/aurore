import type { HealthCheck } from '@aurore/shared';
import { Hono } from 'hono';

export const app = new Hono();

app.get('/api/health', (c) => c.json<HealthCheck>({ status: 'ok' }));
