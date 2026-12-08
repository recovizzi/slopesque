// The Paquets de cartes app (openspec: add-decks-app): my creations — trump sets for the Tarot, card backs and sets of
// robots' names, ten at most together — laid on the card table's felt, each one a little pile (a set of names: three
// robot pills) that tilts under the pointer, that the pointer picks up, moves and throws (DeckTable); a click opens it
// (SetEditor, BackEditor, BotsEditor). « Classique » (Slopesque's own)
// always lies there first: it can't be changed or deleted. Nothing is kept on the device: the piles are tidy again
// on another tab. The entry point the apps' registry loads (features/apps/registry.ts), its own chunk.
import { useEffect, useState, type ReactNode } from 'react';
import { DECK_LIMIT, type DeckView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { Button, EmptyState, LoadingState, Note, Tabs, cls, useMedia } from '../../design';
import { BackEditor } from './BackEditor';
import { BotsPile } from './BotPills';
import { BotsEditor } from './BotsEditor';
import { DeckTable, type TableItem } from './DeckTable';
import { drawn, newName } from './model';
import { BackPile, DeleteConfirm, Ghost, TrumpPile } from './Piles';
import { SetEditor } from './SetEditor';
import { change, remove, useDecks } from './store';

type Tab = 'trumps' | 'backs' | 'bots';
/** Each tab: the kind of its creations, its label (`short` in the narrowest panel), its help, its empty felt, its new
 *  creation. */
const TABS: Record<
  Tab,
  { kind: DeckView['kind']; short: string; long: string; help: string; empty: string; create: string; ghost: string }
> = {
  trumps: {
    kind: 'trumps',
    short: 'Atouts',
    long: 'Atouts du Tarot',
    help: 'Tes jeux d’atouts : l’hôte d’un salon où tu joues peut en choisir un pour le Tarot. ',
    empty:
      'Habille les 21 atouts et l’Excuse de tes images — tous, ou seulement quelques-uns : les autres gardent le Classique. Les numéros restent dessinés par Slopesque.',
    create: 'Nouveau jeu d’atouts',
    ghost: 'Nouveau jeu',
  },
  backs: {
    kind: 'back',
    short: 'Dos',
    long: 'Dos de cartes',
    help: 'Tes dos de cartes : l’hôte d’un salon où tu joues peut en choisir un pour tous les jeux de cartes. ',
    empty: 'Une image, cadrée au format d’une carte : elle devient le dos de toutes les cartes de la table.',
    create: 'Nouveau dos de cartes',
    ghost: 'Nouveau dos',
  },
  bots: {
    kind: 'bots',
    short: 'Robots',
    long: 'Noms de robots',
    help: 'Tes noms de robots : l’hôte d’un salon où tu joues peut en choisir un pour les robots de la table. ',
    empty: 'Dix noms, tous différents : les robots de la table les piochent au hasard.',
    create: 'Nouveau jeu de noms de robots',
    ghost: 'Nouveau jeu',
  },
};
const TAB_IDS = Object.keys(TABS) as Tab[];
const FULL = 'Dix créations sur dix (atouts, dos et noms ensemble) : supprime-en une pour en créer une autre.';

/** What the app shows: the felt of a tab, a creation opened, or a new one not saved yet (a trump set is created at
 *  once, then opened). */
type View = { kind: 'list' } | { kind: 'edit'; id: string } | { kind: 'new'; deck: 'back' | 'bots' };
const LIST: View = { kind: 'list' };

interface EditorProps {
  /** null: a new creation. */
  design: DeckView | null;
  narrow: boolean;
  full: boolean;
  /** A new creation's name. */
  name: string;
  onBack: () => void;
  onDelete: () => void;
}
/** Each kind's editor. */
const EDITORS: Record<DeckView['kind'], (p: EditorProps) => ReactNode> = {
  trumps: ({ name: _, design, ...p }) => design && <SetEditor design={design} {...p} />,
  back: p => <BackEditor {...p} />,
  bots: ({ narrow: _, ...p }) => <BotsEditor {...p} />,
};

export function DecksApp() {
  const narrow = useMedia('(max-width: 480px)'), // the panel at its narrowest (360 px): shorter labels, smaller cards
    online = useStore(s => s.conn === 'ok'),
    me = useStore(s => s.account?.name ?? '');
  const { list, error } = useDecks();
  const [view, setView] = useState<View>(LIST),
    [asked, setAsked] = useState<DeckView | null>(null),
    [tab, setTab] = useState<Tab>('trumps'), // kept while a creation is open
    [tidy, setTidy] = useState(0);
  useEffect(() => {
    if (online) void useDecks.getState().load();
  }, [online]);

  if (!list)
    return error || !online ? (
      <EmptyState icon="cards" framed>
        {error || 'Pas de connexion au serveur : tes créations reviennent avec elle.'}
      </EmptyState>
    ) : (
      <LoadingState>Tes créations…</LoadingState>
    );
  const full = list.length >= DECK_LIMIT,
    opened = view.kind === 'edit' ? (list.find(d => d.id === view.id) ?? null) : null,
    editing = opened?.kind ?? (view.kind === 'new' ? view.deck : null);
  const named = (kind: DeckView['kind']) =>
    newName(
      kind,
      me,
      list.map(d => d.name),
    );
  if (editing)
    return (
      <div className="dk-app">
        {EDITORS[editing]({
          design: opened,
          narrow,
          full,
          name: named(editing),
          onBack: () => setView(LIST),
          onDelete: () => opened && setAsked(opened),
        })}
        {asked && (
          <DeleteConfirm
            d={asked}
            onCancel={() => setAsked(null)}
            onDelete={() => {
              setAsked(null);
              setView(LIST);
              void remove(asked.id);
            }}
          />
        )}
      </div>
    );
  return (
    <DecksFelt
      list={list}
      narrow={narrow}
      online={online}
      tab={tab}
      tidy={tidy}
      named={named}
      onTab={setTab}
      onTidy={() => setTidy(t => t + 1)}
      onView={setView}
    />
  );
}

interface FeltProps {
  list: DeckView[];
  narrow: boolean;
  online: boolean;
  tab: Tab;
  /** « Ranger la table » clicked so many times. */
  tidy: number;
  /** A new creation's name. */
  named: (kind: DeckView['kind']) => string;
  onTab: (t: Tab) => void;
  onTidy: () => void;
  onView: (v: View) => void;
}

/** The felt of a tab: Classique first, then my creations of its kind as piles; « Nouveau… » on top. */
function DecksFelt({ list, narrow, online, tab, tidy, named, onTab, onTidy, onView }: FeltProps) {
  const full = list.length >= DECK_LIMIT,
    { kind, ...words } = TABS[tab],
    own = list.filter(d => d.kind === kind);
  const create = async () => {
    if (kind !== 'trumps') return onView({ kind: 'new', deck: kind });
    const d = await change('decks:create', { kind: 'trumps', name: named('trumps'), back: null, names: null });
    if (d) onView({ kind: 'edit', id: d.id });
  };
  // a card's size, or a group of three robot pills' (wider than tall)
  const w = kind === 'bots' ? (narrow ? 132 : 150) : narrow ? 74 : 100,
    h = kind === 'bots' ? (narrow ? 96 : 108) : Math.round((w * 84) / 60);
  const pile = (d: DeckView | null) =>
    kind === 'trumps' ? (
      <TrumpPile d={d} />
    ) : kind === 'back' ? (
      <BackPile d={d} />
    ) : (
      <BotsPile names={d?.names ?? null} />
    );
  const items: TableItem[] = [
    {
      id: 'classic',
      label: `Classique, ${kind === 'bots' ? 'les robots' : 'le jeu'} de Slopesque (par défaut)`,
      node: pile(null),
      tag: (
        <>
          <b>Classique</b>
          <small>par défaut</small>
        </>
      ),
    },
    ...own.map(d => ({
      id: d.id,
      label: `${d.name}${d.kind === 'trumps' ? `, ${drawn(d)} cartes sur 22 illustrées` : d.names ? ` : ${d.names.slice(0, 3).join(', ')}…` : ''}`,
      node: pile(d),
      tag: (
        <>
          <b>{d.name}</b>
          {d.kind === 'trumps' && drawn(d) < 22 && <small>{drawn(d)}/22</small>}
        </>
      ),
    })),
    ...(own.length === 0 && !full
      ? [
          {
            id: 'new',
            label: words.create,
            node: <Ghost label={words.ghost} />,
          },
        ]
      : []),
  ];
  return (
    <div className="dk-app">
      <Tabs
        value={tab}
        onChange={onTab}
        className="dk-tabs"
        tabs={TAB_IDS.map(id => ({
          id,
          label: (
            <>
              {narrow ? TABS[id].short : TABS[id].long}{' '}
              <span className="dk-n">{list.filter(d => d.kind === TABS[id].kind).length}</span>
            </>
          ),
        }))}
      >
        <span
          className={cls('dk-count', full && 'is-full')}
          tabIndex={0}
          data-tip="Tes créations, atouts, dos et noms de robots ensemble : 10 au plus"
        >
          {list.length}/{DECK_LIMIT}
        </span>
        <Button size="sm" icon="plus" disabled={full || !online} onClick={() => void create()}>
          {narrow ? 'Créer' : words.ghost}
        </Button>
      </Tabs>
      {full ? (
        <Note tone="alert" className="dk-help">
          {FULL}
        </Note>
      ) : (
        <Note className="dk-help">
          {words.help}
          {kind === 'bots'
            ? 'Glisse et lance les groupes ; un clic en ouvre un.'
            : 'Glisse et lance les cartes ; un clic en ouvre une.'}
        </Note>
      )}
      <DeckTable
        key={tab}
        items={items}
        w={w}
        h={h}
        tidy={tidy}
        onOpen={id => (id === 'new' ? void create() : id !== 'classic' && onView({ kind: 'edit', id }))}
      >
        {own.length === 0 && <p className="dk-empty">{words.empty}</p>}
      </DeckTable>
      <div className="dk-foot">
        <Button variant="ghost" size="xs" icon="shuffle" onClick={onTidy}>
          Ranger la table
        </Button>
        <small>Clavier : Espace prend une carte, les flèches la déplacent.</small>
      </div>
    </div>
  );
}
