import { z } from 'zod';

/** A kind of measurement the app can read from Apple Health. */
export const healthSampleTypes = ['steps', 'heart_rate', 'body_mass', 'sleep_minutes'] as const;
export type HealthSampleType = (typeof healthSampleTypes)[number];

/** One measurement, as sent by the mobile app to the server. */
export const healthSampleSchema = z.object({
  type: z.enum(healthSampleTypes),
  value: z.number().finite(),
  unit: z.string().min(1),
  startAt: z.iso.datetime(),
  endAt: z.iso.datetime(),
});
export type HealthSample = z.infer<typeof healthSampleSchema>;

/** Response of `GET /api/health`. */
export interface HealthCheck {
  status: 'ok';
}
