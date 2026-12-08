// A room's key in a pill (the header, a room's page, the window to create one): a click copies it. A button (Pressable)
// with its own pill (rooms.css), not a Badge: a Badge is a static label, this one is clicked and says « Copiée ✓ ».
import { cls, Icon, Pressable, useCopy } from '../../design';

export function KeyBadge({ k, big }: { k: string; big?: boolean }) {
  const { state: copied, copy } = useCopy();
  return (
    <Pressable
      className={cls('key-badge', big && 'big', copied && `is-${copied}`)}
      onClick={() => void copy(k)}
      title="Clé du salon : cliquer pour la copier"
      aria-label={`Copier la clé du salon ${k}`}
    >
      <Icon name="key" />
      <span>{copied === 'ok' ? 'Copiée ✓' : copied === 'fail' ? 'Copie impossible' : k}</span>
    </Pressable>
  );
}
