# Recovery score

`computeRecoveryScore(history)` turns the latest day of sleep, heart-rate
variability (HRV) and resting heart rate into a 0–100 recovery score. It is a
pure function: it reads no health data, writes nothing and never logs values.
The caller passes synthetic or collected daily entries shaped as
`{ date: 'YYYY-MM-DD', sleepMinutes?, hrvMs?, restingHeartRate? }`. The most
recent dated entry is treated as today, whatever its position in the array.

## Baseline

The personal baseline is every entry strictly before today and no more than 30
calendar days before it. Entries older than 30 days are ignored; today is never
part of its own baseline. At least **7** baseline days are required. With six
days or fewer the result is `insufficient-baseline`: the score is `null`, there
are no components, and `missing` lists all three components. `baselineDays`
always reports the real number of days found in the window, including when it is
too small.

Each component also needs at least **7** usable values in that window. Missing
values are skipped when the baseline average is computed, but a component with
fewer than seven values is unavailable for today even if today has a value.

## Components

Each component compares today's value with the mean of its baseline values. The
neutral point is **50**: a value equal to the baseline scores 50.

- Sleep and HRV: `50 + 50 * (today / baseline - 1)`.
- Resting heart rate: `50 + 50 * (1 - today / baseline)`, because a lower
  resting heart rate is better.

Every component score is rounded and clamped to **0–100**. The raw `value` and
the baseline mean are returned unchanged so the caller can explain the result.

The overall score weights sleep at **40 %**, HRV at **35 %** and resting heart
rate at **25 %**. When a component is missing, its weight is removed and the
remaining weights are renormalized: with sleep absent, HRV and resting heart
rate share the score in a 35:25 ratio. The final weighted score is rounded.

## Statuses and missing values

- `ok`: all three components are available.
- `partial`: at least one component is available; `missing` lists the absent
  keys in the order sleep, HRV, resting heart rate.
- `insufficient-baseline`: fewer than seven baseline days.
- `insufficient-data`: the baseline is long enough, but no component can be
  computed (for example every value for today is missing).

A missing value today, or a component baseline with fewer than seven values,
leaves that component out, adds it to `missing`, and still scores the others.
An empty or invalid history returns `insufficient-baseline` with
`baselineDays: 0`; no input throws.

## Example

A 30-day baseline has 480 sleep minutes, 60 ms HRV and 60 bpm resting heart
rate. Today has 540 minutes, 72 ms and 54 bpm:

- sleep: `50 + 50 * (540 / 480 - 1) = 56.25`, rounded to 56;
- HRV: `50 + 50 * (72 / 60 - 1) = 60`;
- resting heart rate: `50 + 50 * (1 - 54 / 60) = 55`;
- overall: `0.40 * 56 + 0.35 * 60 + 0.25 * 55 = 57.15`, rounded to **57**.

So the result is `{ score: 57, status: 'ok', baselineDays: 30 }` with the three
component scores above.
