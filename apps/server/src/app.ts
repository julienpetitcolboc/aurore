import type { HealthCheck } from '@aurore/shared';
import { Hono } from 'hono';
import { requireBearerToken } from './auth';
import { healthRoutes } from './routes/health';

export const app = new Hono();

// Every route, known or unknown, goes through the bearer check; only the two health paths are public.
app.use('*', requireBearerToken);

app.get('/health', (c) => c.json<HealthCheck>({ status: 'ok' }));
app.get('/api/me', (c) => c.json({ ok: true }));

// Routes that receive or expose measurements live in src/routes (protected area, see AGENTS.md).
app.route('/', healthRoutes);
