// For the tests that open the studio: the thumbnails behind their pages are caught up in the background from the
// opening (session/thumbs.ts); a test waits for their end before its first step, so that no update comes after it.
import { waitFor } from '@testing-library/react';

/** The catching up is real work (every page read and drawn): longer than a test's usual wait on a busy machine. */
const CATCHING_UP = 8000;

export const thumbsCaughtUp = () =>
  waitFor(
    () => {
      if (document.querySelector('.mph-studio-main[aria-busy="true"]')) throw new Error('thumbnails catching up');
    },
    { timeout: CATCHING_UP },
  );
