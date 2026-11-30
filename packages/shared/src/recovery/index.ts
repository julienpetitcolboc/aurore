/**
 * A pure recovery score built from sleep, HRV and resting heart rate.
 *
 * The module does not read, store or log any health data: it receives synthetic
 * or collected values and returns numbers. See README.md for the rules.
 */

export type RecoveryComponentKey = 'sleep' | 'hrv' | 'restingHeartRate';

export type RecoveryStatus = 'ok' | 'partial' | 'insufficient-baseline' | 'insufficient-data';

export interface RecoveryDay {
  /** Calendar day, `YYYY-MM-DD`. The most recent day is treated as today. */
  date: string;
  sleepMinutes?: number | null;
  hrvMs?: number | null;
  restingHeartRate?: number | null;
}

export interface RecoveryComponentScore {
  key: RecoveryComponentKey;
  /** Today's value. */
  value: number;
  /** Mean of the usable values in the 30-day baseline. */
  baseline: number;
  /** Rounded and clamped to 0–100. */
  score: number;
}

export interface RecoveryScore {
  score: number | null;
  status: RecoveryStatus;
  components: RecoveryComponentScore[];
  missing: RecoveryComponentKey[];
  baselineDays: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const BASELINE_WINDOW_DAYS = 30;
const MIN_BASELINE_DAYS = 7;

const COMPONENTS: {
  key: RecoveryComponentKey;
  weight: number;
  /** Sleep and HRV score above 50 when today is above the baseline; resting heart rate is the reverse. */
  higherIsBetter: boolean;
}[] = [
  { key: 'sleep', weight: 40, higherIsBetter: true },
  { key: 'hrv', weight: 35, higherIsBetter: true },
  { key: 'restingHeartRate', weight: 25, higherIsBetter: false },
];

const ALL_KEYS: RecoveryComponentKey[] = COMPONENTS.map((component) => component.key);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const dayValue = (date: string): number | null => {
  const time = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(time) ? null : time;
};

const componentValue = (day: RecoveryDay, key: RecoveryComponentKey): number | null => {
  if (key === 'sleep') return isFiniteNumber(day.sleepMinutes) ? day.sleepMinutes : null;
  if (key === 'hrv') return isFiniteNumber(day.hrvMs) ? day.hrvMs : null;
  return isFiniteNumber(day.restingHeartRate) ? day.restingHeartRate : null;
};

const clampScore = (value: number): number => Math.min(100, Math.max(0, Math.round(value)));

const insufficient = (status: RecoveryStatus, baselineDays: number): RecoveryScore => ({
  score: null,
  status,
  components: [],
  missing: [...ALL_KEYS],
  baselineDays,
});

/**
 * Computes a 0–100 recovery score from the latest day against a personal baseline.
 * Returns `insufficient-baseline` with fewer than 7 baseline days, and never throws.
 */
export const computeRecoveryScore = (history: RecoveryDay[]): RecoveryScore => {
  const days = new Map<string, RecoveryDay>();
  for (const day of Array.isArray(history) ? history : []) {
    if (!day || typeof day.date !== 'string' || dayValue(day.date) === null) continue;
    // One entry per calendar day: a repeated date keeps the last value.
    days.set(day.date, day);
  }

  const dated = [...days.values()]
    .map((day) => ({ day, time: dayValue(day.date)! }))
    .sort((a, b) => a.time - b.time);
  const latest = dated[dated.length - 1];
  if (!latest) return insufficient('insufficient-baseline', 0);

  const oldest = latest.time - BASELINE_WINDOW_DAYS * DAY_MS;
  const baseline = dated.filter((entry) => entry.time < latest.time && entry.time >= oldest);
  const baselineDays = baseline.length;
  if (baselineDays < MIN_BASELINE_DAYS) return insufficient('insufficient-baseline', baselineDays);

  const components: RecoveryComponentScore[] = [];
  const missing: RecoveryComponentKey[] = [];

  for (const component of COMPONENTS) {
    const value = componentValue(latest.day, component.key);
    const values = baseline
      .map((entry) => componentValue(entry.day, component.key))
      .filter(isFiniteNumber);

    if (value === null || values.length < MIN_BASELINE_DAYS) {
      missing.push(component.key);
      continue;
    }

    const average = values.reduce((sum, candidate) => sum + candidate, 0) / values.length;
    // A zero baseline has no usable ratio (and is not a real resting heart rate).
    if (!(average > 0)) {
      missing.push(component.key);
      continue;
    }

    const raw = component.higherIsBetter
      ? 50 + 50 * (value / average - 1)
      : 50 + 50 * (1 - value / average);
    components.push({ key: component.key, value, baseline: average, score: clampScore(raw) });
  }

  if (components.length === 0) return insufficient('insufficient-data', baselineDays);

  const totalWeight = components.reduce(
    (sum, score) => sum + (COMPONENTS.find((component) => component.key === score.key)?.weight ?? 0),
    0,
  );
  const weighted = components.reduce(
    (sum, score) =>
      sum + score.score * (COMPONENTS.find((component) => component.key === score.key)?.weight ?? 0),
    0,
  );

  return {
    score: Math.round(weighted / totalWeight),
    status: components.length === ALL_KEYS.length ? 'ok' : 'partial',
    components,
    missing,
    baselineDays,
  };
};
