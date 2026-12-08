// A file's size in French units, the one format of the panel (the chat's attachment, the Stickers' review and sheets,
// the Dessin's projects): kibi-based (1 Ko = 1 024 octets, as the files' own managers say it), at least « 1 Ko », a
// decimal under 10 Mo (« 1,4 Mo »), none from there (« 18 Mo »).
const KO = 1024,
  MO = KO * KO;

export function formatBytes(bytes: number) {
  if (bytes < MO) return `${Math.max(1, Math.round(bytes / KO))} Ko`;
  const mo = bytes / MO;
  return `${mo.toLocaleString('fr-FR', { maximumFractionDigits: mo < 10 ? 1 : 0 })} Mo`;
}
