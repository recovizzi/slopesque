// A picture's file read from its address (a server's, a provider's, or this device's `blob:` URL).

/** The file at `url` (credentials never sent, except for a `blob:` URL which has none to send), or null on any failure. */
export async function fetchBlob(url: string): Promise<Blob | null> {
  try {
    const r = await fetch(url, url.startsWith('blob:') ? {} : { mode: 'cors', credentials: 'omit' });
    return r.ok ? await r.blob() : null;
  } catch {
    return null;
  }
}
