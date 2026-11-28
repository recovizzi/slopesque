// ?kit: HoverTip — the library's tooltip, mounted here for the whole page (the app mounts it once, in App): hovered or
// focused with Tab, a message's time gives its full date, an absence its duration, a count the names behind it.
// Fixed moments: the page's screenshots stay the same.
import { HoverTip, Note, Presence, Timestamp } from '../../../design';
import { KitItem } from '../parts';

export const title = 'HoverTip';
export const order = 89;

const AT = new Date(2026, 10, 28, 14, 32).getTime();
const SINCE = new Date(2026, 10, 28, 9, 0).getTime();

export default function Tips() {
  return (
    <>
      <HoverTip />
      <Note>Au survol, ou au clavier (Tab) : l'infobulle ; Échap la cache.</Note>
      <div className="kit-row">
        <KitItem label="Timestamp : la date complète">
          <Timestamp at={AT} />
        </KitItem>
        <KitItem label="Presence : la durée d'absence">
          <span>
            Hugo
            <Presence state="gone" since={SINCE} host />
          </span>
        </KitItem>
        <KitItem label="data-names : qui a réagi">
          <span data-names="Léa, Tom">👍 2</span>
        </KitItem>
      </div>
    </>
  );
}
