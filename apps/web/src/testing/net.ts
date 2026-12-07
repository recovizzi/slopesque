// The panel's network, faked for a component test: `vi.mock('<…>/app/net', () => import('<…>/testing/net').then(m =>
// m.fakeNet))`. Every request is recorded in `sent` and answered with `answerWith`'s reply (a success without value
// by default); an upload is refused. A test empties `sent` and restores the reply with `resetNet()` before each case.
export interface Sent {
  ev: string;
  body: unknown;
}
type Reply = { ok: true; value: unknown } | { ok: false; error: string };

export const sent: Sent[] = [];
const OK: Reply = { ok: true, value: null };
let reply: Reply = OK;

/** The reply every following request gets. */
export const answerWith = (r: Reply) => {
  reply = r;
};
export const resetNet = () => {
  sent.length = 0;
  reply = OK;
};

export const fakeNet = {
  request: (ev: string, body: unknown) => {
    sent.push({ ev, body });
    return Promise.resolve(reply);
  },
  upload: () => Promise.resolve({ ok: false, error: 'non' }),
  toggleGifFavorite: () => {},
};
