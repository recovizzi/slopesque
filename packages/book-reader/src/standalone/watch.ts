// What a reader follows of its page: the address (`#page-N` typed or followed) and the tab shown or hidden. Each
// reader in turn (the 3D one, then the 2D one taking over) follows it, and stops when it hands over.

export interface PageWatch {
  /** The address changed. */
  hash(): void;
  /** The tab was shown (true) or hidden. */
  visible(shown: boolean): void;
}

/** The page followed; the function returned stops. */
export function watchPage(w: PageWatch): () => void {
  const hash = () => w.hash();
  const visible = () => w.visible(!document.hidden);
  addEventListener('hashchange', hash);
  document.addEventListener('visibilitychange', visible);
  return () => {
    removeEventListener('hashchange', hash);
    document.removeEventListener('visibilitychange', visible);
  };
}
