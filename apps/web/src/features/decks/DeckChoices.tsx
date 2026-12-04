// « Paramètres de partie » → « Apparence des cartes » (openspec: add-decks-app): the host chooses the trumps (the
// Tarot only), the back and the robots' names (every card game) among the creations of the room's current members,
// « Classique » (Slopesque's own) always first. Three RichSelects: a set's option shows its creator above on the left
// (his colour), its name, x/22 when partial, then its 22 cards in a Marquee that scrolls while the option is hovered;
// a back's, a grid of three; a set of names', as a set's, its ten names as robot pills in the Marquee. For the whole
// table: at once outside a deal, from the next deal during one. « Créer les tiens » opens the app. The others read the
// choice (DeckInfo, in place of the controls).
import type { CardGameKey, DeckKind, RoomDeckView } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { Button, Dot, Field, Icon, Marquee, Note, RichSelect, cssVars, type RichOption } from '../../design';
import { useApps } from '../apps/store';
import { BackFace } from '../cards/PlayingCard';
import { TrumpCard } from '../cards/tarot/TarotCard';
import { BotsRow } from './BotPills';
import { drawn, ORDER } from './model';
import { ofKind, useLookChoice, useOwner, useRoomDecks } from './room';

const CLASSIC = 'classic';
type Owner = ReturnType<ReturnType<typeof useOwner>>;

/** A set's 22 cards in a row (the Excuse first): scrolling on hover, or still. */
export const TrumpRow = ({ d, run = 'hover' }: { d: RoomDeckView | null; run?: 'hover' | 'off' }) => (
  <Marquee run={run}>
    {ORDER.map(n => (
      <TrumpCard key={n} n={n} art={d?.cards[String(n)]} className={run === 'off' ? 'dk-mini xs' : 'dk-mini'} />
    ))}
  </Marquee>
);

/** Whose creation: his name in his colour and its name (« Classique, par défaut » for none). */
export function OwnerLine({ d, who, bots }: { d: RoomDeckView | null; who: Owner | null; bots?: boolean }) {
  if (!d || !who)
    return (
      <span className="dk-owner">
        <Icon name={bots ? 'bot' : 'cards'} />
        <b>Classique</b>
        <span className="dk-set">par défaut</span>
      </span>
    );
  return (
    <span className="dk-owner" style={cssVars({ c: who.color })}>
      <Dot color={who.color} size="xs" />
      <b>{who.name}</b>
      <span className="dk-set">{d.name}</span>
    </span>
  );
}

const named = (d: RoomDeckView | null, who: Owner | null) => (d && who ? `${d.name}, de ${who.full}` : 'Classique');
/** A set of names' option: its creator above, then its ten names scrolling on hover (null: Slopesque's). */
const botsOption = (d: RoomDeckView | null, who: Owner | null): RichOption<string> => ({
  id: d?.id ?? CLASSIC,
  label: `${named(d, who)} : ${(d?.names ?? []).join(', ') || 'les robots de Slopesque'}`,
  node: (
    <>
      <span className="dk-opt-head">
        <OwnerLine d={d} who={who} bots />
      </span>
      <BotsRow names={d?.names ?? null} />
    </>
  ),
});

export function DeckChoices({ game, host }: { game: CardGameKey; host: boolean }) {
  const list = useRoomDecks(),
    choice = useLookChoice(),
    owner = useOwner();
  const pick = async (kind: DeckKind, id: string) => {
    const r = await request('cards:look', { kind, id: id === CLASSIC ? null : id });
    if (!r.ok) useStore.getState().fail(r.error);
  };
  const sets = [null, ...ofKind(list, 'trumps')],
    backs = [null, ...ofKind(list, 'back')],
    bots = [null, ...ofKind(list, 'bots')];
  const t = sets.find(d => d?.id === choice.trumps) ?? null,
    b = backs.find(d => d?.id === choice.back) ?? null,
    r = bots.find(d => d?.id === choice.bots) ?? null;
  const setOption = (d: RoomDeckView | null): RichOption<string> => {
    const who = d && owner(d.owner),
      n = d ? drawn(d) : 22;
    return {
      id: d?.id ?? CLASSIC,
      label: d ? `${named(d, who)} : ${n} cartes sur 22 illustrées` : 'Classique',
      node: (
        <>
          <span className="dk-opt-head">
            <OwnerLine d={d} who={who} />
            {d && n < 22 && <span className="dk-drawn">{n}/22</span>}
          </span>
          <TrumpRow d={d} />
        </>
      ),
    };
  };
  const backOption = (d: RoomDeckView | null): RichOption<string> => {
    const who = d && owner(d.owner);
    return {
      id: d?.id ?? CLASSIC,
      label: named(d, who),
      node: (
        <span className="dk-bopt" style={who ? cssVars({ c: who.color }) : undefined}>
          <b className="dk-bname">{who ? who.name : 'Classique'}</b>
          <BackFace back={d} className="dk-bcard" />
          <span className="dk-set">{d ? d.name : 'par défaut'}</span>
        </span>
      ),
    };
  };
  return (
    <>
      <hr className="sep" />
      <h3 className="section">Apparence des cartes</h3>
      {game === 'tarot' && (
        <Field as="div" label="Atouts">
          <RichSelect
            label="Atouts"
            value={t?.id ?? CLASSIC}
            options={sets.map(setOption)}
            onChange={id => void pick('trumps', id)}
            disabled={!host}
            className="dk-pick"
            face={
              <>
                <OwnerLine d={t} who={t && owner(t.owner)} />
                <TrumpRow d={t} run="off" />
              </>
            }
          />
        </Field>
      )}
      <Field as="div" label="Dos des cartes">
        <RichSelect
          label="Dos des cartes"
          value={b?.id ?? CLASSIC}
          options={backs.map(backOption)}
          onChange={id => void pick('back', id)}
          disabled={!host}
          columns={3}
          className="dk-pick"
          face={
            <>
              <BackFace back={b} className="dk-mini" />
              <OwnerLine d={b} who={b && owner(b.owner)} />
            </>
          }
        />
      </Field>
      <Field as="div" label="Noms des robots">
        <RichSelect
          label="Noms des robots"
          value={r?.id ?? CLASSIC}
          options={bots.map(d => botsOption(d, d && owner(d.owner)))}
          onChange={id => void pick('bots', id)}
          disabled={!host}
          className="dk-pick"
          face={
            <>
              <OwnerLine d={r} who={r && owner(r.owner)} bots />
              <BotsRow names={r?.names ?? null} run="off" />
            </>
          }
        />
      </Field>
      <Note>
        Les créations des joueurs du salon, faites dans l’application Paquets de cartes ; « Classique » : celles de
        Slopesque. Pour toute la table : tout de suite avant la première donne ; ensuite, à la distribution de la donne
        suivante (de la main suivante au Hold’em) — une donne garde les siens jusqu’à la fin de ses résultats.
      </Note>
      <Button
        variant="ghost"
        size="sm"
        icon="cards"
        className="dk-open-app"
        onClick={() => useApps.getState().launch('decks')}
      >
        Créer les tiens : Paquets de cartes
      </Button>
    </>
  );
}

/** What the others see in « Partie »: the host's choice, read only. */
export function DeckInfo({ game }: { game: CardGameKey }) {
  const list = useRoomDecks(),
    choice = useLookChoice(),
    owner = useOwner();
  const t = ofKind(list, 'trumps').find(d => d.id === choice.trumps) ?? null,
    b = ofKind(list, 'back').find(d => d.id === choice.back) ?? null,
    r = ofKind(list, 'bots').find(d => d.id === choice.bots) ?? null;
  return (
    <div className="dk-info">
      {game === 'tarot' && (
        <div className="dk-info-row">
          <span className="ro-label">Atouts</span>
          <span className="dk-info-set">
            <OwnerLine d={t} who={t && owner(t.owner)} />
            <TrumpRow d={t} />
          </span>
        </div>
      )}
      <div className="dk-info-row">
        <span className="ro-label">Dos des cartes</span>
        <span className="dk-info-back">
          <BackFace back={b} className="dk-mini md" />
          <OwnerLine d={b} who={b && owner(b.owner)} />
        </span>
      </div>
      <div className="dk-info-row">
        <span className="ro-label">Noms des robots</span>
        <span className="dk-info-set">
          <OwnerLine d={r} who={r && owner(r.owner)} bots />
          <BotsRow names={r?.names ?? null} />
        </span>
      </div>
    </div>
  );
}
