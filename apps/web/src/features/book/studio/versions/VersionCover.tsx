// A version's cover as it was, in a small frame (the window's rows): its thumbnail read from the studio, shown by an
// object URL revoked when the row goes or shows another version; an empty frame while it comes, or without one.
import { useEffect, useState } from 'react';
import { Thumb } from '../../../../design';
import type { VersionsApi } from './api';

export function VersionCover({ api, id }: { api: Pick<VersionsApi, 'cover'>; id: string }) {
  const [shown, setShown] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    let live = true,
      url: string | null = null;
    void api
      .cover(id)
      .then(blob => {
        if (!live || !blob) return;
        url = URL.createObjectURL(blob);
        setShown({ id, url });
      })
      .catch(() => {});
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [api, id]);
  return shown?.id === id ? (
    <Thumb src={shown.url} className="mph-version-pic" />
  ) : (
    <Thumb className="mph-version-pic">
      <span className="mph-version-blank" />
    </Thumb>
  );
}
