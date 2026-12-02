// The open apps (openspec add-personal-apps): pure values in, values out. The list runs from the app shown most
// recently (left) to the least recent; each entry keeps when it was opened, for the rule of 5: a 6th opening closes
// the one opened first, not the one shown least recently (design.md, decision 2).

export const MAX_OPEN = 5;
/** An open app not brought to the foreground for this long closes by itself (a week). */
export const IDLE_CLOSE_MS = 7 * 24 * 60 * 60 * 1000;

export interface OpenApp {
  id: string;
  /** When it was opened (ms): the oldest goes first at the 6th. */
  at: number;
  /** When it was last in the foreground (ms): the week without it closes the app. */
  seen: number;
}
export interface AppsState {
  /** Most recently shown first. */
  open: OpenApp[];
  /** The app on the stage (null: the room). */
  active: string | null;
}
export const NO_APPS: AppsState = { open: [], active: null };

/** What opening `id` does: show it (already open), open it, or ask first to close `oldest` (5 open). */
export type Opening = { kind: 'show' } | { kind: 'open' } | { kind: 'full'; oldest: string };

export function opening(s: AppsState, id: string): Opening {
  if (s.open.some(o => o.id === id)) return { kind: 'show' };
  if (s.open.length < MAX_OPEN) return { kind: 'open' };
  return { kind: 'full', oldest: oldest(s)! };
}

/** The app opened first (null: none open). */
export const oldest = (s: AppsState) =>
  s.open.reduce<OpenApp | null>((o, x) => (!o || x.at < o.at ? x : o), null)?.id ?? null;

/** `id` shown: moved to the left, or opened there (at `now`). Never more than MAX_OPEN: the caller closes one first
 *  (opening: `full`); past it, the oldest is dropped. */
export function show(s: AppsState, id: string, now: number): AppsState {
  const was = s.open.find(o => o.id === id);
  let rest = s.open.filter(o => o.id !== id);
  if (!was && rest.length >= MAX_OPEN) {
    const old = oldest({ open: rest, active: null });
    rest = rest.filter(o => o.id !== old);
  }
  return { open: [{ id, at: was?.at ?? now, seen: now }, ...rest], active: id };
}

/** `id` closed: the room is shown again if it was on the stage. */
export function close(s: AppsState, id: string): AppsState {
  return { open: s.open.filter(o => o.id !== id), active: s.active === id ? null : s.active };
}

/** Back to the room: the apps stay open (the one leaving the stage was in the foreground until `now`). */
export const toRoom = (s: AppsState, now: number): AppsState => ({
  open: s.open.map(o => (o.id === s.active ? { ...o, seen: now } : o)),
  active: null,
});

/** The apps not in the foreground for IDLE_CLOSE_MS (the one on the stage never: it is in the foreground). */
export const idle = (s: AppsState, now: number, limit = IDLE_CLOSE_MS) =>
  s.open.filter(o => o.id !== s.active && now - o.seen >= limit).map(o => o.id);

/** What was kept on the device, checked: the known apps that can be opened (`ok`), each once, 5 at most; the one shown
 *  if it is still open. */
export function restore(raw: unknown, ok: (id: string) => boolean): AppsState {
  if (!raw || typeof raw !== 'object') return NO_APPS;
  const r = raw as { open?: unknown; active?: unknown };
  const seen = new Set<string>(),
    open: OpenApp[] = [];
  for (const o of Array.isArray(r.open) ? (r.open as unknown[]) : []) {
    const e = o as { id?: unknown; at?: unknown; seen?: unknown } | null;
    if (!e || typeof e.id !== 'string' || typeof e.at !== 'number' || seen.has(e.id) || !ok(e.id)) continue;
    seen.add(e.id);
    if (open.length < MAX_OPEN) open.push({ id: e.id, at: e.at, seen: typeof e.seen === 'number' ? e.seen : e.at });
  }
  const active = typeof r.active === 'string' && seen.has(r.active) ? r.active : null;
  return { open, active: open.some(o => o.id === active) ? active : null };
}

/** The open apps in the order they were opened: the order their panes are mounted in (an iframe moved in the DOM
 *  reloads; this one never changes for an app while it stays open). */
export const byOpening = (open: readonly OpenApp[]) => [...open].sort((x, y) => x.at - y.at);
