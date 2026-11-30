import { describe, expect, it } from 'vitest';
import { healthSampleSchema } from './index';

// Synthetic values only: real health data is never committed.
describe('healthSampleSchema', () => {
  it('accepts a valid sample', () => {
    const sample = {
      type: 'steps',
      value: 1200,
      unit: 'count',
      startAt: '2026-01-01T08:00:00.000Z',
      endAt: '2026-01-01T09:00:00.000Z',
    };
    expect(healthSampleSchema.parse(sample)).toEqual(sample);
  });

  it('rejects an unknown type', () => {
    const result = healthSampleSchema.safeParse({
      type: 'mood',
      value: 1,
      unit: 'count',
      startAt: '2026-01-01T08:00:00.000Z',
      endAt: '2026-01-01T09:00:00.000Z',
    });
    expect(result.success).toBe(false);
  });
});
