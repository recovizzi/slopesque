// The MP3 encoder's worker (spec T-270, T-273): a file of the bundle (`new Worker(new URL(…), { type: 'module' })`),
// never a `blob:` worker, which Firefox refuses. It loads LAME's `.wasm` (its own file, under the extension's CSP
// `'wasm-unsafe-eval'`), encodes the channels it is given and says how far it is. One sound per worker: the page ends
// it when done, or to cancel.
import wasmUrl from './lame/mp3.wasm?url';
import { encodeMp3 } from './mp3';
import type { EncodeReply, EncodeRequest } from './encode';

const post = (m: EncodeReply, transfer: Transferable[] = []) => postMessage(m, { transfer });

addEventListener('message', (e: MessageEvent<EncodeRequest>) => {
  const { channels, quality } = e.data;
  void (async () => {
    try {
      const wasm = await (await fetch(wasmUrl)).arrayBuffer();
      const mp3 = await encodeMp3(wasm, channels, quality, done => post({ type: 'progress', done }));
      post({ type: 'done', mp3 }, [mp3.buffer]);
    } catch (err) {
      post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  })();
});
