// Small text rules shared by the features: the accents of a string folded away, a string as a file-name slug, and the
// words said when the server is out of reach.

/** Why an action is greyed while the connection to the server is down. */
export const OFFLINE = 'Pas de connexion au serveur.';

/** `s` without its accents (« Élodie » → « Elodie »), the case kept. */
export const foldAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** « Les amis du jeudi » → `les-amis-du-jeudi`: lower case, no accents, `[a-z0-9]` words joined by `-`; cut to `max`
 *  characters (before its edges' dashes go) when given. */
export const slug = (s: string, max?: number) =>
  foldAccents(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, max)
    .replace(/^-+|-+$/g, '');
