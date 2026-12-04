// ?kit: the colours of design/tokens/tokens.css — the theme's (light or dark), then the fixed ones.
export const title = 'Couleurs';
export const order = 10;

const COLORS = [
  '--bg',
  '--surface',
  '--surface-2',
  '--text',
  '--muted',
  '--border',
  '--accent',
  '--accent-text',
  '--danger',
];
const FIXED = [
  '--disk-fill',
  '--on-color',
  '--paper',
  '--ink',
  '--ok',
  '--ok-text',
  '--warn',
  '--wait',
  '--crown',
  '--presence-gone',
  '--star',
  '--backdrop',
  '--felt',
  '--felt-dark',
  '--felt-line',
  '--felt-text',
  '--gold',
  '--pure-white',
  '--pure-black',
  '--checker-1',
  '--checker-2',
];

const Swatch = ({ name }: { name: string }) => (
  <span className="kit-swatch">
    <span style={{ background: `var(${name})` }} />
    {name}
  </span>
);

export default function Colors() {
  return (
    <>
      <div className="kit-row">
        {COLORS.map(c => (
          <Swatch key={c} name={c} />
        ))}
      </div>
      <div className="kit-row">
        {FIXED.map(c => (
          <Swatch key={c} name={c} />
        ))}
      </div>
    </>
  );
}
