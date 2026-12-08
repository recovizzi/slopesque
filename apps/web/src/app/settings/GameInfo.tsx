// Partie, for the players who aren't the host: each setting on its line — what it is (and does) on the left, the
// host's choice on the right — read only; a long choice goes on its own line.
import type { ReactNode } from 'react';
import { ACTIVITY_NAMES, DISK_MODE_NAMES, cardGameOf, type RoomState } from '@slopesque/shared';
import { ACT_HELP } from './texts';
import { Avatar, Badge, Note } from '../../design';
import { cardsRows } from '../../features/cards/settings/CardsSettings';
import { DeckInfo } from '../../features/decks/DeckChoices';
import { useInRoom } from '../session';

type Row = [label: string, help: string, value: ReactNode];

function diskRows(room: RoomState): Row[] {
  const d = { ...room.disk.rules, ...room.disk.pending },
    amphi = d.mode === 'amphi';
  return [
    ['Sujet', 'La question posée à chaque tour', d.topic],
    [
      'Extrémités',
      'Les deux bouts du demi-disque',
      <>
        {d.left} <span className="ro-arrow">↔</span> {d.right}
      </>,
    ],
    [
      'Mode de scrutin',
      amphi ? "Une colonne pour l'hôte, un siège par candidat" : 'Chacun place son rayon où il veut',
      DISK_MODE_NAMES[amphi ? 'amphi' : 'ray'],
    ],
    ['Temps de réponse', 'Pour placer sa réponse', `${d.roundSeconds} s`],
  ];
}

/** The lines of the activity's settings. */
function rowsOf(room: RoomState): Row[] {
  const act = room.activity.activity;
  if (act === 'disk') return diskRows(room);
  if (act === 'wheel')
    return [
      [
        'Propositions',
        "Écrites par l'hôte dans la zone de jeu",
        String(room.wheel.items.filter(i => i.label.trim()).length),
      ],
      ['Tirage', 'Le numéro du tirage en cours', `n° ${room.wheel.round}`],
    ];
  if (act === 'cards') return cardsRows(room);
  return [];
}

export function GameInfo() {
  const room = useInRoom(),
    act = room.activity.activity,
    host = room.members.find(m => m.id === room.hostId);
  const rows: Row[] = [['Activité', ACT_HELP[act], ACTIVITY_NAMES[act]], ...rowsOf(room)];
  return (
    <>
      <div className="ro-head">
        <span className="ro-who">Réglé par l'hôte</span>
        {host && (
          <span className="ro-host">
            <Avatar name={host.name} hue={host.hue} photo={host.photo} size="sm" />
            {host.name}
          </span>
        )}
      </div>
      <ul className="ro-settings">
        {rows.map(([label, help, value]) => (
          <li key={label} className={typeof value !== 'string' || value.length > 16 ? 'is-long' : ''}>
            <span className="ro-label">{label}</span>
            <Badge tone="soft" className="ro-value">
              {value}
            </Badge>
            <small className="ro-help">{help}</small>
          </li>
        ))}
      </ul>
      {act === 'cards' && <DeckInfo game={cardGameOf(room.activity)} />}
      <Note>Seul l'hôte modifie la partie ; propose une autre activité au vote avec /activity.</Note>
    </>
  );
}
