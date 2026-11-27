/** A server address reached without encryption, other than this machine or the local network (realtime-sync,
 *  Connexion chiffrée): the panel shows « Connexion non chiffrée ». */
export function isInsecureUrl(address: string): boolean {
  let u: URL;
  try {
    u = new URL(address);
  } catch {
    return false;
  }
  if (u.protocol === 'https:' || u.protocol === 'wss:') return false;
  const h = u.hostname.replace(/^\[|\]$/g, '');
  const local =
    h === 'localhost' ||
    h === '::1' ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h.endsWith('.local');
  return !local;
}

/** An address that points at this machine (localhost, 127.*, ::1). In development, a PUBLIC_URL that is not local
 *  sends the uploads (`PUBLIC_URL/api/media`) to another server, which refuses them (403). */
export function isLocalUrl(address: string): boolean {
  try {
    const h = new URL(address).hostname.replace(/^\[|\]$/g, '');
    return h === 'localhost' || h === '::1' || /^127\./.test(h);
  } catch {
    return false;
  }
}

/** The warning for a development environment whose PUBLIC_URL is not this machine, or `null`. The host is not
 *  printed (the repository and the logs are public). */
export function devPublicUrlWarning(nodeEnv: string | undefined, publicUrl: string): string | null {
  if (nodeEnv === 'production' || isLocalUrl(publicUrl)) return null;
  return "PUBLIC_URL est une adresse publique en développement : les envois d'images iront vers ce serveur et seront refusés (403). Mets une adresse locale (http://localhost:23100) dans .env.";
}
