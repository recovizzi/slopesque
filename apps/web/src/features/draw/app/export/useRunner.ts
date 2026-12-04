// The export window's one action at a time: its card id while it waits for the server; an error is said in a Toast
// (and returned, for the card that keeps it), a success is confirmed by a Toast.
import { useState } from 'react';
import { useStore } from '../../../../app/store';

export interface Runner {
  /** The card whose action is running. */
  busy: string | null;
  /** Runs `job` for card `id`: its error to say, or null once done (`said` is then the Toast). */
  run(id: string, job: () => Promise<string | null>, said: string): Promise<string | null>;
}

export function useRunner(): Runner {
  const [busy, setBusy] = useState<string | null>(null);
  const run: Runner['run'] = async (id, job, said) => {
    setBusy(id);
    let error: string | null;
    try {
      error = await job();
    } catch {
      error = 'Ça n’a pas marché : réessaie.';
    }
    setBusy(null);
    const st = useStore.getState();
    if (error) st.fail(error);
    else st.toast(said, 'ok');
    return error;
  };
  return { busy, run };
}
