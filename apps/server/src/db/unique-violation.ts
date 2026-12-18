/** Whether a Postgres error is a unique constraint violation (23505), as the driver or Drizzle's wrapper raises it. */
export const isUniqueViolation = (e: unknown) =>
  [(e as { code?: string }).code, (e as { cause?: { code?: string } }).cause?.code].includes('23505');
