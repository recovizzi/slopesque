// ?kit: Avatar, in its sizes, clickable, a robot's.
import { Avatar } from '../../../design';

export const title = 'Avatar';
export const order = 60;
const none = () => undefined;

export default function Avatars() {
  return (
    <div className="kit-row">
      <Avatar name="Zoé" hue={140} size="xs" />
      <Avatar name="Léa" hue={222} />
      <Avatar name="Tom" hue={12} size="md" />
      <Avatar name="Zoé" hue={140} size="lg" />
      <Avatar name="Max" hue={280} size="md" onClick={none} label="Profil" />
      <Avatar name="Robot" hue={0} robot size="xs" />
      <Avatar name="Robot" hue={0} robot />
      <Avatar name="Robot" hue={0} robot size="md" />
    </div>
  );
}
