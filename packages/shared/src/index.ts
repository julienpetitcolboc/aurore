export * from './health';
export * from './recovery';

/** Response of `GET /api/health`. */
export interface HealthCheck {
  status: 'ok';
}
