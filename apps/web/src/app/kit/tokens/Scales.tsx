// ?kit: the scales of design/tokens/tokens.css — radii, shadows, text sizes.
export const title = 'Rayons, ombres, textes';
export const order = 20;

const RADII = [
  '--radius-xs',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius',
  '--radius-xl',
  '--radius-2xl',
  '--radius-pill',
];
const SHADOWS = ['--shadow-sm', '--shadow-pop', '--shadow'];
const TEXT = [
  '--text-2xs',
  '--text-xs',
  '--text-sm',
  '--text-md',
  '--text-base',
  '--text-lg',
  '--text-xl',
  '--text-2xl',
];

export default function Scales() {
  return (
    <>
      <div className="kit-row">
        {RADII.map(r => (
          <span key={r} className="kit-box" style={{ borderRadius: `var(${r})` }}>
            {r.slice(9) || 'radius'}
          </span>
        ))}
      </div>
      <div className="kit-row">
        {SHADOWS.map(s => (
          <span key={s} className="kit-box" style={{ boxShadow: `var(${s})` }}>
            {s.slice(9) || 'shadow'}
          </span>
        ))}
      </div>
      <div className="kit-row">
        {TEXT.map(t => (
          <span key={t} style={{ fontSize: `var(${t})` }}>
            {t.slice(7)} Aa
          </span>
        ))}
      </div>
    </>
  );
}
