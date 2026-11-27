// ?kit: List and ListRow (framed, bare, divided, bare set closer by its custom properties, selectable, current,
// disabled), and Choice's media, tile, selected, current (with a Badge in its corner).
import { useState } from 'react';
import { Avatar, Badge, Choice, List, ListRow } from '../../../design';

export const title = 'List, ListRow, Choice (tuile)';
export const order = 81;
const none = () => undefined;

export default function Lists() {
  const [sel, setSel] = useState('b');
  const [pick, setPick] = useState('poll');
  return (
    <div className="kit-col">
      <List>
        <ListRow media={<Avatar name="Léa" hue={222} />} title="Léa" help="hôte" aside="12 pts" />
        <ListRow media={<Avatar name="Tom" hue={12} />} title="Tom" current aside="8 pts" />
      </List>
      <List variant="bare">
        <ListRow media={<Avatar name="Zoé" hue={140} />} title="Zoé, une ligne sans cadre" aside="5 pts" />
        <ListRow media={<Avatar name="Max" hue={280} />} title="Max" aside="2 pts" />
      </List>
      <List variant="divided">
        {['a', 'b', 'c'].map(k => (
          <ListRow key={k} title={`Salon ${k}`} help="3 joueurs" selected={sel === k} onClick={() => setSel(k)} />
        ))}
        <ListRow title="Salon fermé" disabled tooltip="Fermé par son hôte" onClick={none} />
      </List>
      <List variant="bare" className="kit-close">
        <ListRow media={<Avatar name="Léa" hue={222} />} title="Léa" aside="hôte" />
        <ListRow media={<Avatar name="Tom" hue={12} />} title="Tom" aside="membre" />
      </List>
      <Choice title="Choisi" help="selected" selected onClick={none} />
      <Choice title="Avec média" help="media" media={<Avatar name="Zoé" hue={140} />} onClick={none} />
      <div className="kit-row">
        {[
          ['poll', 'Sondage'],
          ['wheel', 'Roulette'],
        ].map(([k, name]) => (
          <Choice
            key={k}
            layout="tile"
            title={name}
            media={<Avatar name={name} hue={k === 'poll' ? 30 : 200} size="lg" />}
            selected={pick === k}
            onClick={() => setPick(k)}
          />
        ))}
        <Choice
          layout="tile"
          title="Demi-disque"
          help="current"
          media={<Avatar name="Demi-disque" hue={270} size="lg" />}
          current
          onClick={none}
        >
          <Badge className="kit-corner">en cours</Badge>
        </Choice>
      </div>
    </div>
  );
}
