// The banner of a document sent being edited, with its countdown running on the server's time (editor/EditBanner.tsx
// is pure: it takes `now`). Its own component, so the clock's tick redraws the banner alone, not the editor.
import { useServerNow } from '../../app/clock';
import { EditBanner, type EditBannerProps } from './editor/EditBanner';

export function LiveEditBanner(props: Omit<EditBannerProps, 'now'>) {
  const now = useServerNow(5000);
  return <EditBanner {...props} now={now} />;
}
