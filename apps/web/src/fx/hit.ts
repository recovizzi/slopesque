// The fist that knocks a player's photo out (see strike.ts for the shared pieces).
import { span, wait, type FxLayer, type Who } from './layer';
import { arrive, debris, glyph, play, shake, spikes } from './strike';

export async function hit(layer: FxLayer, w: Who) {
  const s = layer.spot(w),
    S = s.size,
    P = s.seat ? Math.max(S * 2.2, 40) : S; // the props: at a table, big enough to be seen
  await arrive(s);
  const room = Math.min(P * 1.9, layer.width / 2 - P * 0.45); // it starts inside the area
  const fist = glyph(s.box, '🤜', P * 0.82, 'fist'),
    from = -room;
  await play(
    fist,
    [
      { transform: `translate(${from}px, ${P * 0.08}px) rotate(-18deg) scale(.6)`, opacity: 0 },
      { transform: `translate(${from + P * 0.3}px, ${P * 0.04}px) rotate(-6deg) scale(1)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${from - P * 0.05}px, 0) rotate(-16deg) scale(.95)`, opacity: 1, offset: 0.62 }, // it winds up
      { transform: `translate(${-P * 0.66}px, 0) rotate(4deg) scale(1.12)`, opacity: 1 }, // and strikes
    ],
    { duration: 560, easing: 'cubic-bezier(.55,0,.85,.35)' },
  );
  spikes(s, -P * 0.42, 0, P * 0.9);
  debris(s, {
    at: [-P * 0.3, 0],
    count: 4,
    bit: () => span('fx-star', '✦'),
    dist: P * 0.9,
    ms: 520,
    spread: [-2.4, 2.4],
  });
  void shake(s, P * 0.06);
  void play(
    fist,
    [
      { transform: `translate(${-P * 0.66}px, 0) rotate(4deg) scale(1.12)`, opacity: 1 },
      { transform: `translate(${-P * 0.45}px, 0) rotate(8deg) scale(1.05)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${-P * 0.75}px, ${P * 0.1}px) rotate(-6deg) scale(.9)`, opacity: 0 },
    ],
    { duration: 420, easing: 'ease-out' },
  );
  await play(
    s.face,
    [
      // knocked out
      { transform: 'none', opacity: 1 },
      { transform: `translate(${S * 0.14}px, 0) rotate(12deg) scale(.88, 1.08)`, opacity: 1, offset: 0.12 },
      { transform: `translate(${P * 1.7}px, ${-P * 0.75}px) rotate(420deg) scale(.3)`, opacity: 0 },
    ],
    { duration: 680, easing: 'cubic-bezier(.3,0,.75,.55)' },
  );
  await wait(260);
  s.done();
}
