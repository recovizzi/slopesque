// « Télécharger » (openspec add-draw-app, « Télécharger »): PNG, WebP, and SVG only when everything is vector (else
// greyed, its reason said under the formats); for an animation, the animated WebP, the GIF (its progress shown, its
// 1-bit transparency said) and the current frame's PNG — never an SVG. The chosen format is rendered at the work's own
// size — « Libre » cropped to its content — and its weight shown; the file bears the project's name.
import { useRef, useState } from 'react';
import { Meter, Segmented } from '../../../../design';
import { OutputCard } from './OutputCard';
import { saveAs } from './download';
import { ANIMATED_SVG, animatedDownloads, DOWNLOADS, isAnimation, kilo, type DownloadFormat } from './outputs';
import { fileName } from '../model';
import type { CardProps } from './Cards';
import { useRender } from './useRender';

export function DownloadCard({ handle, name, busy, info }: CardProps) {
  const animated = isAnimation(info);
  const formats = animated ? animatedDownloads(info.frame ?? 1) : DOWNLOADS;
  const [format, setFormat] = useState<DownloadFormat['value']>(formats[0]!.value);
  const [progress, setProgress] = useState({ key: '', done: 0 });
  const link = useRef<HTMLAnchorElement>(null);
  const blockers = animated ? [ANIMATED_SVG] : info.svgBlockers;
  const chosen = formats.find(f => f.value === format) ?? formats[0]!;
  const key = `download-${format}`;
  const render = useRender(handle, key, h => chosen.make(h, done => setProgress({ key, done })));
  const save = () => {
    if (render.state === 'done' && link.current) saveAs(link.current, render.blob, fileName(name, chosen.ext));
  };
  const working = animated && render.state === 'pending' && chosen.value !== 'png';
  return (
    <OutputCard
      title="Télécharger"
      help={render.state === 'done' ? kilo(render.blob.size) : undefined}
      action="Télécharger"
      onAction={save}
      locked={busy !== null}
      render={render}
    >
      <Segmented
        size="xs"
        label="Format"
        value={format}
        onChange={setFormat}
        options={formats.map(f => ({
          value: f.value,
          label: f.label,
          disabled: f.value === 'svg' && blockers.length > 0,
          title: f.value === 'svg' && blockers.length > 0 ? blockers.join(' · ') : undefined,
        }))}
      />
      {working && <Meter value={progress.key === key ? progress.done : 0} size="sm" label="Préparation" />}
      {chosen.note && <span className="dw-out-help">{chosen.note}</span>}
      {blockers.length > 0 && <span className="dw-out-help">{`SVG : ${blockers.join(' · ')}`}</span>}
      {/* the link the browser clicks to save: kept by the card */}
      <a ref={link} className="dw-download" hidden aria-hidden="true" tabIndex={-1} />
    </OutputCard>
  );
}
