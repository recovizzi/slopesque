// The print check of a page (spec F-095…F-098): its zones (zones.ts), what it measures (measure.ts), its alerts
// (check.ts) with their sentences (messages.ts), and their fixes (fix.ts); the whole book's lines, its binding's
// (book.ts); the alerts' keys and their « Contrôlé » mark (keys.ts).
export {
  GOOD_DPI,
  MIN_STROKE_PT,
  POOR_DPI,
  PRINT_FIX_LABELS,
  PRINT_RULES,
  printAlertCounts,
  printCheck,
  type PrintAlert,
  type PrintFix,
  type PrintLevel,
  type PrintRule,
} from './check.js';
export { applyPrintFix } from './fix.js';
export { bookAlerts, fillLabel, rebindLabel, type BookAlert, type BookRule } from './book.js';
export { keptKeys, MAX_CHECKED, toggleKey } from './keys.js';
export { PRINT_DPI, PX_PER_PT } from './measure.js';
export { IMPORTANT_KINDS, isImportant, printZones, type PrintZones, type Side } from './zones.js';
