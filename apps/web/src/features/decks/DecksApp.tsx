// The Paquets de cartes app (openspec: add-decks-app): my creations — trump sets for the Tarot, card backs and sets of
// robots' names, ten at most together — laid on the card table's felt, each one a little pile (a set of names: three
// robot pills) that tilts under the pointer, that the pointer picks up, moves and throws (DeckTable); a click opens it
// (SetEditor, BackEditor, BotsEditor). « Classique » (Slopesque's own)
// always lies there first: it can't be changed or deleted. Nothing is kept on the device: the piles are tidy again
// on another tab. The entry point the apps' registry loads (features/apps/registry.ts), its own chunk.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { DECK_LIMIT, type DeckView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { Button, EmptyState, LoadingState, Note, Tabs, cls } from '../../design';
import { BackEditor } from './BackEditor';
import { BotsPile } from './BotPills';
import { BotsEditor } from './BotsEditor';
import { DeckTable, type TableItem } from './DeckTable';
import { drawn, newName } from './model';
import { BackPile, DeleteConfirm, Ghost, TrumpPile } from './Piles';
import { SetEditor } from './SetEditor';
import { change, remove, useDecks } from './store';

type Tab = 'trumps' | 'backs' | 'bots';
const KIND: Record<Tab, DeckView['kind']> = { trumps: 'trumps', backs: 'back', bots: 'bots' };
/** Each tab's words: its help, its empty felt, its new creation. */
const WORDS: Record<Tab, { help: string; empty: string; create: string; ghost: string }> = {
  trumps: {
    help: 'Tes jeux d’atouts : l’hôte d’un salon où tu joues peut en choisir un pour le Tarot. ',
    empty:
      'Habille les 21 atouts et l’Excuse de tes images — tous, ou seulement quelques-uns : les autres gardent le Classique. Les numéros restent dessinés par Slopesque.',
    create: 'Nouveau jeu d’atouts',
    ghost: 'Nouveau jeu',
  },
  backs: {
    help: 'Tes dos de cartes : l’hôte d’un salon où tu joues peut en choisir un pour tous les jeux de cartes. ',
    empty: 'Une image, cadrée au format d’une carte : elle devient le dos de toutes les cartes de la table.',
    create: 'Nouveau dos de cartes',
    ghost: 'Nouveau dos',
  },
  bots: {
    help: 'Tes noms de robots : l’hôte d’un salon où tu joues peut en choisir un pour les robots de la table. ',
    empty: 'Dix noms, tous différents : les robots de la table les piochent au hasard.',
    create: 'Nouveau jeu de noms de robots',
    ghost: 'Nouveau jeu',
  },
};
const narrowQ = typeof matchMedia === 'function' ? matchMedia('(max-width: 480px)') : null;
/** The panel at its narrowest (360 px): shorter labels, smaller cards. */
export const useNarrow = () =>
  useSyncExternalStore(
    f => (narrowQ?.addEventListener('change', f), () => narrowQ?.removeEventListener('change', f)),
    () => narrowQ?.matches ?? false,
  );
const FULL = 'Dix créations sur dix (atouts, dos et noms ensemble) : supprime-en une pour en créer une autre.';

export function DecksApp() {
  const narrow = useNarrow(),
    online = useStore(s => s.conn === 'ok'),
    me = useStore(s => s.account?.name ?? '');
  const { list, error } = useDecks();
  const [tab, setTab] = useState<Tab>('trumps'),
    [open, setOpen] = useState<string | null>(null),
    [creating, setCreating] = useState<'back' | 'bots' | null>(null),
    [asked, setAsked] = useState<DeckView | null>(null),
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
    opened = list.find(d => d.id === open) ?? null;
  const confirm = asked && (
    <DeleteConfirm
      d={asked}
      onCancel={() => setAsked(null)}
      onDelete={() => {
        setAsked(null);
        setOpen(null);
        void remove(asked.id);
      }}
    />
  );
  if (opened?.kind === 'trumps')
    return (
      <div className="dk-app">
        <SetEditor
          design={opened}
          narrow={narrow}
          full={full}
          onBack={() => setOpen(null)}
          onDelete={() => setAsked(opened)}
        />
        {confirm}
      </div>
    );
  const named = (kind: DeckView['kind']) =>
    newName(
      kind,
      me,
      list.map(d => d.name),
    );
  if (creating === 'bots' || opened?.kind === 'bots')
    return (
      <div className="dk-app">
        <BotsEditor
          design={opened}
          full={full}
          name={named('bots')}
          onBack={() => (setCreating(null), setOpen(null))}
          onDelete={() => opened && setAsked(opened)}
        />
        {confirm}
      </div>
    );
  if (creating === 'back' || opened?.kind === 'back')
    return (
      <div className="dk-app">
        <BackEditor
          design={opened}
          narrow={narrow}
          full={full}
          name={named('back')}
          onBack={() => (setCreating(null), setOpen(null))}
          onDelete={() => opened && setAsked(opened)}
        />
        {confirm}
      </div>
    );

  const kind = KIND[tab],
    words = WORDS[tab],
    own = list.filter(d => d.kind === kind);
  const create = async () => {
    if (kind !== 'trumps') return setCreating(kind);
    const d = await change('decks:create', { kind: 'trumps', name: named('trumps'), back: null, names: null });
    if (d) setOpen(d.id);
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
  const count = (k: DeckView['kind']) => list.filter(d => d.kind === k).length;
  return (
    <div className="dk-app">
      <Tabs
        value={tab}
        onChange={setTab}
        className="dk-tabs"
        tabs={[
          {
            id: 'trumps',
            label: (
              <>
                {narrow ? 'Atouts' : 'Atouts du Tarot'} <span className="dk-n">{count('trumps')}</span>
              </>
            ),
          },
          {
            id: 'backs',
            label: (
              <>
                {narrow ? 'Dos' : 'Dos de cartes'} <span className="dk-n">{count('back')}</span>
              </>
            ),
          },
          {
            id: 'bots',
            label: (
              <>
                {narrow ? 'Robots' : 'Noms de robots'} <span className="dk-n">{count('bots')}</span>
              </>
            ),
          },
        ]}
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
        onOpen={id => (id === 'new' ? void create() : id !== 'classic' && setOpen(id))}
      >
        {own.length === 0 && <p className="dk-empty">{words.empty}</p>}
      </DeckTable>
      <div className="dk-foot">
        <Button variant="ghost" size="xs" icon="shuffle" onClick={() => setTidy(t => t + 1)}>
          Ranger la table
        </Button>
        <small>Clavier : Espace prend une carte, les flèches la déplacent.</small>
      </div>
    </div>
  );
}
