// Acceptance tests for issue #6: a pure recovery score from sleep, HRV and resting heart rate,
// compared with the personal baseline of the last 30 days.
//
// Public contract the implementation must provide:
//   packages/shared/src/recovery/index.ts exports computeRecoveryScore(history)
//   history: { date: 'YYYY-MM-DD', sleepMinutes?, hrvMs?, restingHeartRate? }[] (synthetic values only)
//   result: { score: number | null, status: 'ok' | 'partial' | 'insufficient-baseline' | 'insufficient-data',
//             components: { key: 'sleep' | 'hrv' | 'restingHeartRate', value, baseline, score }[],
//             missing: RecoveryComponentKey[], baselineDays: number }
//
// Rules fixed by these tests (also documented in packages/shared/src/recovery/README.md):
//   - the last dated entry is today; the baseline is the entries strictly before today and no older than
//     30 calendar days before it; it needs at least 7 usable values, not counting today;
//   - sleep and HRV: 50 + 50 * (today / baseline - 1); resting heart rate: 50 + 50 * (1 - today / baseline);
//     each component score is rounded and clamped to 0–100;
//   - weights: sleep 40 %, HRV 35 %, resting heart rate 25 %, renormalized over the available components;
//     the overall score is rounded;
//   - fewer than 7 baseline days: status 'insufficient-baseline', score null, no component;
//   - a missing value today, or a component baseline with fewer than 7 values: that component is absent
//     and listed in `missing`; the score uses the remaining weights; with no component left the status is
//     'insufficient-data' and the score is null.
//
// The module is loaded lazily with import.meta.glob so that, before the feature exists, each test fails
// on its own with a clear reason instead of the whole file failing to import.
import { describe, expect, it } from 'vitest';

type ComponentKey = 'sleep' | 'hrv' | 'restingHeartRate';

interface RecoveryDay {
  date: string;
  sleepMinutes?: number | null;
  hrvMs?: number | null;
  restingHeartRate?: number | null;
}

interface ComponentScore {
  key: ComponentKey;
  value: number;
  baseline: number;
  score: number;
}

interface RecoveryScore {
  score: number | null;
  status: 'ok' | 'partial' | 'insufficient-baseline' | 'insufficient-data';
  components: ComponentScore[];
  missing: ComponentKey[];
  baselineDays: number;
}

type Compute = (history: RecoveryDay[]) => RecoveryScore;

const moduleLoaders = import.meta.glob('../../../packages/shared/src/recovery/index.ts');
const sharedLoaders = import.meta.glob('../../../packages/shared/src/index.ts');
const docLoaders = import.meta.glob('../../../packages/shared/src/recovery/README.md', { query: '?raw', import: 'default' });

const recoveryModule = (Object.values(moduleLoaders)[0] ? await Object.values(moduleLoaders)[0]!() : {}) as Partial<{
  computeRecoveryScore: Compute;
}>;

const sharedModule = (Object.values(sharedLoaders)[0] ? await Object.values(sharedLoaders)[0]!() : {}) as Partial<{
  computeRecoveryScore: Compute;
}>;

const compute = (history: RecoveryDay[]): RecoveryScore => {
  if (typeof recoveryModule.computeRecoveryScore !== 'function') {
    throw new Error('packages/shared/src/recovery/index.ts does not export computeRecoveryScore');
  }
  return recoveryModule.computeRecoveryScore(history);
};

const readDocumentation = async (): Promise<string> => {
  const load = Object.values(docLoaders)[0];
  if (!load) return '';
  return (await load()) as string;
};

const DAY = 24 * 60 * 60 * 1000;
const dayBefore = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - days * DAY).toISOString().slice(0, 10);

const TODAY = '2026-11-30';

const entry = (
  date: string,
  sleepMinutes: number | null = 480,
  hrvMs: number | null = 60,
  restingHeartRate: number | null = 60,
): RecoveryDay => ({ date, sleepMinutes, hrvMs, restingHeartRate });

/** The `count` days immediately before `date`, oldest first. */
const previousDays = (date: string, count: number) =>
  Array.from({ length: count }, (_, index) => dayBefore(date, count - index));

const baseline = (count = 30) => previousDays(TODAY, count).map((date) => entry(date));
const today = (sleepMinutes: number | null = 540, hrvMs: number | null = 72, restingHeartRate: number | null = 54) =>
  entry(TODAY, sleepMinutes, hrvMs, restingHeartRate);

const component = (result: RecoveryScore, key: ComponentKey) => result.components.find((item) => item.key === key);

/** Days before the 30-day window: they must never move the baseline. */
const oldOutliers = ['2026-09-01', '2026-09-15', '2026-10-01', '2026-10-20', '2026-10-30'].map((date) =>
  entry(date, 100, 200, 30),
);

const expectComponents = (result: RecoveryScore, expected: [ComponentKey, number, number, number][]) => {
  expect(result.components.map((item) => item.key)).toEqual(expected.map(([key]) => key));
  for (const [key, value, baselineValue, score] of expected) {
    const found = component(result, key);
    expect(found, `${key} missing`).toBeDefined();
    expect(found!.value, `${key} value`).toBe(value);
    expect(found!.baseline, `${key} baseline`).toBe(baselineValue);
    expect(found!.score, `${key} score`).toBe(score);
  }
};

describe('#6 a known synthetic day gives the expected score and components', () => {
  const history = [...baseline(), today()];

  it('is exposed by the shared package entry point', () => {
    expect(
      typeof sharedModule.computeRecoveryScore,
      'packages/shared/src/index.ts does not re-export computeRecoveryScore',
    ).toBe('function');
  });

  it('returns the expected 0–100 score', () => {
    const result = compute(history);
    // sleep 50 + 50 * (540 / 480 - 1) = 56.25 → 56
    // HRV   50 + 50 * (72 / 60 - 1) = 60
    // RHR   50 + 50 * (1 - 54 / 60) = 55
    // 0.40 * 56 + 0.35 * 60 + 0.25 * 55 = 57.15 → 57
    expect(result.score).toBe(57);
    expect(result.status).toBe('ok');
    expect(result.missing).toEqual([]);
    expect(result.baselineDays).toBe(30);
  });

  it('returns each component with its value, its baseline and its score', () => {
    expectComponents(compute(history), [
      ['sleep', 540, 480, 56],
      ['hrv', 72, 60, 60],
      ['restingHeartRate', 54, 60, 55],
    ]);
  });

  it('ignores the entries older than the 30-day window', () => {
    const withOld = [...oldOutliers, ...baseline(), today()];
    const result = compute(withOld);
    expect(result.score).toBe(57);
    expect(result.baselineDays).toBe(30);
    expectComponents(result, [
      ['sleep', 540, 480, 56],
      ['hrv', 72, 60, 60],
      ['restingHeartRate', 54, 60, 55],
    ]);
  });

  it('does not depend on the order of the history', () => {
    const result = compute([...history].reverse());
    expect(result.score).toBe(57);
    expect(result.baselineDays).toBe(30);
    expectComponents(result, [
      ['sleep', 540, 480, 56],
      ['hrv', 72, 60, 60],
      ['restingHeartRate', 54, 60, 55],
    ]);
  });

  it('clamps every component to 0–100', () => {
    const result = compute([...baseline(), entry(TODAY, 2000, 0.1, 200)]);
    expectComponents(result, [
      ['sleep', 2000, 480, 100],
      ['hrv', 0.1, 60, 0],
      ['restingHeartRate', 200, 60, 0],
    ]);
    expect(result.score).toBe(40);
    expect(result.status).toBe('ok');
  });

  it('accepts exactly 7 baseline days and scores a day equal to the baseline at 50', () => {
    const result = compute([...previousDays(TODAY, 7).map((date) => entry(date)), entry(TODAY)]);
    expect(result.status).toBe('ok');
    expect(result.baselineDays).toBe(7);
    expectComponents(result, [
      ['sleep', 480, 480, 50],
      ['hrv', 60, 60, 50],
      ['restingHeartRate', 60, 60, 50],
    ]);
    expect(result.score).toBe(50);
  });
});

describe('#6 fewer than 7 days of history marks the baseline as insufficient', () => {
  it('does not invent a score with 6 baseline days, even when today is present', () => {
    const result = compute([...previousDays(TODAY, 6).map((date) => entry(date)), today()]);
    expect(result.status).toBe('insufficient-baseline');
    expect(result.score).toBeNull();
    expect(result.components).toEqual([]);
    expect(result.missing).toEqual(['sleep', 'hrv', 'restingHeartRate']);
    expect(result.baselineDays).toBe(6);
  });

  it('handles an empty history without throwing', () => {
    const call = () => compute([]);
    expect(call).not.toThrow();
    const result = call();
    expect(result.status).toBe('insufficient-baseline');
    expect(result.score).toBeNull();
    expect(result.components).toEqual([]);
    expect(result.baselineDays).toBe(0);
  });
});

describe('#6 a missing value leaves its component out and signals it', () => {
  it('omits sleep when today has no sleep value and scores the other components', () => {
    const result = compute([...baseline(), today(null, 72, 54)]);
    expect(result.status).toBe('partial');
    expect(result.missing).toEqual(['sleep']);
    expect(result.components.map((item) => item.key)).toEqual(['hrv', 'restingHeartRate']);
    expectComponents(result, [
      ['hrv', 72, 60, 60],
      ['restingHeartRate', 54, 60, 55],
    ]);
    // (0.35 * 60 + 0.25 * 55) / 0.60 = 57.92 → 58
    expect(result.score).toBe(58);
    expect(result.baselineDays).toBe(30);
  });

  it('omits a component whose baseline has fewer than 7 values, even when today has a value', () => {
    const days = previousDays(TODAY, 30);
    const sparse = days.map((date, index) =>
      index >= days.length - 3 ? entry(date, 480, [57, 60, 63][index - (days.length - 3)]!, 60) : entry(date, 480, null, 60),
    );
    const result = compute([...sparse, today(540, 72, 54)]);
    expect(result.status).toBe('partial');
    expect(result.missing).toEqual(['hrv']);
    expect(result.components.map((item) => item.key)).toEqual(['sleep', 'restingHeartRate']);
    // (0.40 * 56 + 0.25 * 55) / 0.65 = 55.62 → 56
    expect(result.score).toBe(56);
    expect(component(result, 'sleep')!.score).toBe(56);
    expect(component(result, 'restingHeartRate')!.score).toBe(55);
  });

  it('returns no score and no component when every value is missing today', () => {
    const result = compute([...baseline(), today(null, null, null)]);
    expect(result.status).toBe('insufficient-data');
    expect(result.score).toBeNull();
    expect(result.components).toEqual([]);
    expect(result.missing).toEqual(['sleep', 'hrv', 'restingHeartRate']);
    expect(result.baselineDays).toBe(30);
  });
});

describe('#6 the module documentation explains every rule and threshold', () => {
  it('has a README for the recovery module', async () => {
    const text = (await readDocumentation()).trim();
    expect(text.length, 'packages/shared/src/recovery/README.md is missing or empty').toBeGreaterThan(0);
    expect(text.split(/\s+/).length, 'the documentation is too short to explain the rules').toBeGreaterThan(150);
  });

  it('documents the components, the baseline window and the minimum history', async () => {
    const text = (await readDocumentation()).toLowerCase();
    for (const term of ['sleep', 'hrv', 'resting heart rate']) {
      expect(text, `missing ${term}`).toContain(term);
    }
    for (const threshold of ['7', '30', '0', '100']) {
      expect(text, `missing the threshold ${threshold}`).toMatch(new RegExp(`\\b${threshold}\\b`));
    }
  });

  it('documents the weights, the neutral value, the partial case and the missing value rule', async () => {
    const text = (await readDocumentation()).toLowerCase();
    for (const weight of ['40', '35', '25']) {
      expect(text, `missing the weight ${weight}`).toMatch(new RegExp(`\\b${weight}\\b`));
    }
    expect(text, 'missing the neutral 50').toMatch(/\b50\b/);
    expect(text, 'missing the partial status').toMatch(/\bpartial\b/);
    expect(text, 'missing the insufficient baseline rule').toMatch(/insufficient/);
    expect(text, 'missing the missing-value rule').toMatch(/\bmissing\b|\bmanquante/);
  });
});
