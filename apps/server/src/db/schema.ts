import { doublePrecision, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const healthSamples = pgTable('health_samples', {
  id: uuid('id').primaryKey().defaultRandom(),
  type: text('type').notNull(),
  value: doublePrecision('value').notNull(),
  unit: text('unit').notNull(),
  startAt: timestamp('start_at', { withTimezone: true }).notNull(),
  endAt: timestamp('end_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
