// The addresses of our server's pictures (`/media/:id`): the routes beside a picture, its download.

export type DownloadAs = 'webp' | 'png' | 'gif';

const OURS = /^(.*\/media\/)([A-Za-z0-9_-]+)(?:\.webp)?(?:[?#].*)?$/;
/** Our picture's address at the server's `route` (`download?as=png`; `full`: its large version), or null. */
export function mediaRoute(src: string, route: string) {
  const m = OURS.exec(src);
  return m ? `${m[1]}${m[2]}/${route}` : null;
}
/** The server's download of our picture (`GET /media/:id/download?as=…`, update-image-formats), or null. */
export const downloadUrl = (src: string, as: DownloadAs) => mediaRoute(src, `download?as=${as}`);
