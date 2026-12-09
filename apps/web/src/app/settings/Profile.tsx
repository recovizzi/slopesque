// Profil: my photo in this room, my pseudo, my colour (a rainbow slider: applied 3 s after the last move, refused too
// close to another player's), my double-click reaction, then Compte (the user code).
import { useRef, useState } from 'react';
import { hueColor, hueDistance, MIN_HUE_GAP, RAINBOW } from '@slopesque/engines';
import type { MemberView } from '@slopesque/shared';
import { request } from '../net';
import { usePlayers } from '../players';
import { useStore } from '../store';
import { PhotoField } from './PhotoField';
import { cssVars, Field, Pressable, Range, RichText, TextInput } from '../../design';
import { AccountSection } from '../../features/account/AccountSection';
import { EmojiPicker } from '../../features/pickers/emoji/EmojiPicker';
import { codeOf, THUMBS_UP } from '../../lib/emoji';

type Changes = { name?: string; hue?: number; quickReaction?: string };

/** The changes sent; true when the server took them. */
async function save(p: Changes) {
  const r = await request('profile:set', p);
  if (r.ok) useStore.getState().setAccount(r.value);
  else useStore.getState().fail(r.error);
  return r.ok;
}

export function Profile({ onCode }: { onCode: () => void }) {
  const account = useStore(s => s.account),
    room = useStore(s => s.room),
    players = usePlayers();
  // the pseudo being typed (kept until the server took it); else the account's, which may arrive after
  const [draft, setDraft] = useState<string | null>(null);
  if (!account) return null;
  const name = draft ?? account.name;
  const others = room?.members.filter(m => m.id !== account.id) ?? [];
  return (
    <>
      <PhotoField />
      <Field label="Pseudo">
        <TextInput
          name="pseudo"
          value={name}
          maxLength={20}
          onChange={e => setDraft(e.target.value)}
          onBlur={() => {
            if (name.trim() && name.trim() !== account.name)
              void save({ name: name.trim() }).then(ok => ok && setDraft(null));
            else setDraft(null);
          }}
          onKeyDown={e => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
        />
      </Field>
      <HueField hue={players.hue(account.id)} others={others} />
      <QuickField quick={account.quickReaction || THUMBS_UP} />
      <AccountSection onChange={onCode} />
    </>
  );
}

/** My colour: the whole rainbow, the other players' colours marked under it. */
function HueField({ hue, others }: { hue: number; others: MemberView[] }) {
  const [moving, setMoving] = useState<number | null>(null),
    [note, setNote] = useState('');
  const timer = useRef(0);
  const close = (h: number) => others.find(m => hueDistance(m.hue, h) < MIN_HUE_GAP);
  const shown = moving ?? hue;
  const pos = (v: number) => `calc(11px + (100% - 22px) * ${(v / 359).toFixed(4)})`;
  const move = (h: number) => {
    const other = close(h);
    setMoving(h);
    setNote(other ? `Trop proche de la couleur de ${other.name}.` : 'Appliquée dans 3 secondes…');
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const near = close(h);
      if (near) setNote(`Trop proche de ${near.name} : couleur inchangée.`);
      else {
        void save({ hue: h });
        setNote('');
      }
      setMoving(null);
    }, 3000);
  };
  return (
    <Field as="div" label="Couleur" help={note}>
      <div className="hue" style={cssVars({ h: shown })}>
        <Range
          className="hue-range"
          min={0}
          max={359}
          step={1}
          value={shown}
          style={{ background: RAINBOW }}
          aria-label="Couleur"
          onChange={move}
        />
        <div className="hue-marks">
          {others.map(m => (
            <span
              key={m.id}
              className="hue-mark"
              style={cssVars({ c: hueColor(m.hue) }, { left: pos(m.hue) })}
              title={m.name}
            />
          ))}
        </div>
      </div>
    </Field>
  );
}

/** My reaction to a double click on a message: a standard emoji (a custom one exists only in its room). */
function QuickField({ quick }: { quick: string }) {
  const [note, setNote] = useState(''),
    [picking, setPicking] = useState<Element | null>(null); // the emoji window, next to the button
  return (
    <Field
      as="div"
      label="Réaction au double-clic"
      help={note ? <b>{note}</b> : 'Double-clique sur un message pour réagir avec cet emoji.'}
    >
      <Pressable className="quick-btn" onClick={ev => setPicking(ev.currentTarget)} title="Changer d'emoji">
        <span className="quick-emoji">
          <RichText text={quick} links={false} />
        </span>
        {codeOf(quick) && <code>:{codeOf(quick)}:</code>}
        <small>Changer</small>
      </Pressable>
      {picking && (
        <EmojiPicker
          anchor={picking}
          onPick={e => {
            if (e.startsWith(':'))
              setNote("Choisis un emoji standard : un emoji personnalisé n'existe que dans son salon.");
            else {
              setNote('');
              void save({ quickReaction: e });
            }
          }}
          onClose={() => setPicking(null)}
        />
      )}
    </Field>
  );
}
