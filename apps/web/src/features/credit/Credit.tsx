// The social credit (openspec: chat-activity, Crédit social): a hieroglyph by step (PNG masks in hieroglyphs/, coloured
// by the theme), a player's badge, a change said in the chat. The /credit-social window: CreditModal.tsx.
import { creditWord, fmtCredit, tierOf } from '@slopesque/engines';
import type { MemberView } from '@slopesque/shared';
import { Badge, cls, cssVars, Who } from '../../design';
import { GLYPH_SRC } from './hieroglyphs';

const side = (delta: number) => (delta < 0 ? 'is-take' : 'is-give');

/** The hieroglyph of a change: its step (said by its name), given or taken. */
export function Glyph({ delta }: { delta: number }) {
  const t = tierOf(delta);
  return (
    <span
      className={cls('hiero', side(delta))}
      style={cssVars({ src: `url('${GLYPH_SRC[t.code]}')` })}
      role="img"
      aria-label={`${String.fromCodePoint(parseInt(t.code, 16))} ${t.name}`}
      title={t.name}
      data-glyph={t.code}
    />
  );
}

/** A player's credit: a Badge in monospace, green above 0, red below (its colours and size: .credit-badge). */
export const CreditBadge = ({ v }: { v: number }) => (
  <Badge
    tone="custom"
    mono
    className={cls('credit-badge', v < 0 && 'neg', v > 0 && 'pos')}
    title="Crédit social (/credit-social pour le changer)"
  >
    {fmtCredit(v)}
  </Badge>
);

/** The class of its line in the chat. */
export const CREDIT_LINE_CLASS = 'credit';

/** A change, a line of the chat: who, the hieroglyph and the amount, to whom; then the same in words. */
export function CreditCard({
  data,
  members,
  me,
}: {
  data: { by: string; to: string; delta: number };
  members: ReadonlyMap<string, MemberView>;
  me: string;
}) {
  const name = (id: string) => (id === me ? 'Toi' : (members.get(id)?.name ?? '?'));
  const who = (id: string) => {
    const m = members.get(id);
    return m ? <Who name={name(id)} hue={m.hue} /> : <b>?</b>;
  };
  const n = Math.abs(data.delta);
  return (
    <>
      <div className={cls('credit-card', side(data.delta))}>
        <span className="credit-who">{who(data.by)}</span>
        <span className="credit-act">
          <Glyph delta={data.delta} />
          <b className="credit-delta">{fmtCredit(data.delta)}</b>
        </span>
        <span className="credit-who">{who(data.to)}</span>
      </div>
      <p className="credit-line">
        {name(data.by)} {data.delta < 0 ? 'retire' : 'accorde'} {creditWord(n)} à {name(data.to)} ·{' '}
        {tierOf(data.delta).name}
      </p>
    </>
  );
}
