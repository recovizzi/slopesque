// The page-turn noise (spec « Bruit de page », F-174): a paper rustle, synthesised (filtered noise in grains) and
// encoded by LAME at 64 kb/s mono — the reader's own sound, inlined in its bundle (`data:`), so it plays from
// `file://` too. Off by default; a book turns it on.
import uri from './page-turn.mp3?inline';

export const PAGE_TURN_URI: string = uri;
