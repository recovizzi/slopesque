// ?kit: Avatar, in its sizes and clickable.
import { Avatar } from '../../../design';

export const title = 'Avatar';
export const order = 60;
const none = () => undefined;

export default function Avatars() {
  return (
    <div className="kit-row">
      <Avatar name="Léa" hue={222} />
      <Avatar name="Tom" hue={12} size="" />
      <Avatar name="Zoé" hue={140} size="lg" />
      <Avatar name="Max" hue={280} size="" onClick={none} label="Profil" />
    </div>
  );
}
