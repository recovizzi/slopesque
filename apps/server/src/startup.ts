// The server's start, step by step (external-services, rule 5: a clear message): each step that waits on a service
// (Postgres, the migrations' lock, Redis, RustFS, the port) is named, and one still waiting after SLOW_MS says so in the
// log, again every SLOW_MS, so that a start that hangs is never silent.
import { Logger } from '@nestjs/common';

export const SLOW_MS = 10_000;

/** Runs `work`, the step `name` of the start; says in the log while it is slow. */
export async function startupStep<T>(
  name: string,
  work: () => Promise<T>,
  log: Pick<Logger, 'warn'> = new Logger('Démarrage'),
): Promise<T> {
  const since = Date.now();
  const slow = setInterval(
    () => log.warn(`toujours en attente : ${name} (depuis ${Math.round((Date.now() - since) / 1000)} s)`),
    SLOW_MS,
  ).unref();
  try {
    return await work();
  } finally {
    clearInterval(slow);
  }
}
