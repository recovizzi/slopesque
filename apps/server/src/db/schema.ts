// The database (openspec: plan-slopesque-v1, design decision 5): every table, from the files of tables/ (drizzle-kit
// and the services read this one). Everything of a room goes with it (ON DELETE CASCADE); only accounts live outside
// rooms. Each module's tables live in their own file, which imports `core.ts` and never the other way round.
export * from './tables/core.js';
export * from './tables/books.js';
export * from './tables/proposals.js';
