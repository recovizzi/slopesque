// The panel's network, faked for a component test: `vi.mock('<…>/app/net', () => import('<…>/testing/net').then(m =>
// m.fakeNet))`. Every request is recorded in `sent` and answered with `answerWith`'s reply (a success without value
// by default), unless `answerTo(ev, handler)` gave that event its own reply (or a promise of it: a reply held until the
// test lets it go). An upload fails (« non »). A test empties
// `sent` and restores the replies with `resetNet()` before each case.
export interface Sent {
  ev: string;
  body: unknown;
}
type Reply = { ok: true; value: unknown } | { ok: false; error: string };

export const sent: Sent[] = [];
const OK: Reply = { ok: true, value: null };
type Handler = (body: unknown) => Reply | Promise<Reply>;
let reply: Reply = OK;
const handlers = new Map<string, Handler>();

/** The reply every following request gets. */
export const answerWith = (r: Reply) => {
  reply = r;
};
/** The reply one event gets, computed from its body (over `answerWith`), at once or when its promise settles. */
export const answerTo = (ev: string, handler: Handler) => {
  handlers.set(ev, handler);
};
export const resetNet = () => {
  sent.length = 0;
  reply = OK;
  handlers.clear();
};

export const fakeNet = {
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    const handler = handlers.get(ev);
    return Promise.resolve(handler ? handler(body) : reply);
  },
  upload: () => Promise.resolve<Reply>({ ok: false, error: 'non' }),
};
