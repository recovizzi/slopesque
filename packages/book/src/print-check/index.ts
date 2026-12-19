// The print check of a page (spec F-095…F-098): its zones (zones.ts), what it measures (measure.ts), its alerts
// (check.ts) with their sentences (messages.ts), and their fixes (fix.ts); the whole book's lines, its binding's
// (book.ts); the alerts' keys and their « Contrôlé » mark (keys.ts).
export {
  PRINT_FIX_LABELS,
  printAlertCounts,
  printCheck,
  type PrintAlert,
  type PrintFix,
  type PrintLevel,
  type PrintRule,
} from './check.js';
export { applyPrintFix } from './fix.js';
export { bookAlerts, fillLabel, rebindLabel, type BookAlert } from './book.js';
export { toggleKey } from './keys.js';
export { printZones, type PrintZones, type Side } from './zones.js';
export { bookReport, pagesToCheck, type BookReport, type ReadPage, type ReportPage } from './report.js';
