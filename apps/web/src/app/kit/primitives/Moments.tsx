// ?kit: Timestamp (a moment's time, its full date in the library's tooltip: hovered or focused, with the page's
// HoverTip, composites/Tips.tsx) and Divider (a line across, with or without a label), as
// the chat shows them between its days. Fixed local moments: the page's screenshots stay the same.
import { Fragment, type ReactNode } from 'react';
import { Divider, Timestamp, VisuallyHidden } from '../../../design';

export const title = 'Timestamp, Divider, VisuallyHidden';
export const order = 75;

const AT = new Date(2026, 10, 28, 14, 32).getTime(),
  MORNING = new Date(2026, 10, 28, 9, 5).getTime();

export default function Moments() {
  const rows: [string, ReactNode][] = [
    ['Timestamp', <Timestamp at={AT} />],
    ['Timestamp, matin', <Timestamp at={MORNING} />],
    ['Timestamp, autre infobulle', <Timestamp at={AT} tip="envoyé samedi" />],
    ['Divider', <Divider label="Aujourd'hui" />],
    ['Divider, long', <Divider label="La semaine dernière" />],
    [
      'Divider, sans texte',
      <>
        <Divider />
        {/* VisuallyHidden: here for the kit's inventory, it shows nothing and takes no room */}
        <VisuallyHidden>(lu par un lecteur d'écran seulement)</VisuallyHidden>
      </>,
    ],
  ];
  return (
    <dl className="kit-list">
      {rows.map(([name, piece]) => (
        <Fragment key={name}>
          <dt>{name}</dt>
          <dd>{piece}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
