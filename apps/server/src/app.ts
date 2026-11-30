import { Hono } from 'hono';
import { healthRoutes } from './routes/health';

export const app = new Hono();

// Routes that receive or expose measurements live in src/routes (protected area, see AGENTS.md).
app.route('/', healthRoutes);
