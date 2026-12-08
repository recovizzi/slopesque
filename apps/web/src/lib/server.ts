// The server's address as a player types it, and its health check (GET /api/health, what the Extension tab, the first
// launch and the offline page share).

/** The address without its trailing slashes (and the spaces around it). */
export const serverBase = (address: string) => address.trim().replace(/\/+$/, '');

/** Whether the server at `address` answers its health check within 4 s. */
export async function checkServer(address: string): Promise<'ok' | 'down'> {
  try {
    const r = await fetch(`${serverBase(address)}/api/health`, { signal: AbortSignal.timeout(4000) });
    return r.ok ? 'ok' : 'down';
  } catch {
    return 'down';
  }
}
