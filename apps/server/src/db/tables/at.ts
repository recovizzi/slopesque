import { timestamp } from 'drizzle-orm/pg-core';

/** A required timestamp column that defaults to now. */
export const at = (name: string) => timestamp(name, { withTimezone: true }).notNull().defaultNow();
