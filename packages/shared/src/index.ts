export * from './health';

/** Response of `GET /api/health`. */
export interface HealthCheck {
  status: 'ok';
}
