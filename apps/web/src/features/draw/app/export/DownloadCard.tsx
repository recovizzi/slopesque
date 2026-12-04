// « Télécharger » (openspec add-draw-app, « Télécharger »): PNG, WebP, and SVG only when everything is vector (else
// greyed, its reason said under the formats). The chosen format is rendered at the work's own size — « Libre » cropped
// to its content — and its weight shown; the file bears the project's name.
import { useRef, useState } from 'react';
import { Segmented } from '../../../../design';
import { OutputCard } from './OutputCard';
import { saveAs } from './download';
import { DOWNLOADS, kilo, type DownloadFormat } from './outputs';
import { fileName } from '../model';
import type { CardProps } from './Cards';
import { useRender } from './useRender';

export function DownloadCard({ handle, name, busy, info }: CardProps) {
  const [format, setFormat] = useState<DownloadFormat['value']>('png');
  const link = useRef<HTMLAnchorElement>(null);
  const blockers = info.svgBlockers;
  const chosen = DOWNLOADS.find(f => f.value === format) ?? DOWNLOADS[0]!;
  const render = useRender(handle, `download-${format}`, h => chosen.make(h));
  const save = () => {
    if (render.state === 'done' && link.current) saveAs(link.current, render.blob, fileName(name, chosen.ext));
  };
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
        options={DOWNLOADS.map(f => ({
          value: f.value,
          label: f.label,
          disabled: f.value === 'svg' && blockers.length > 0,
          title: f.value === 'svg' && blockers.length > 0 ? blockers.join(' · ') : undefined,
        }))}
      />
      {blockers.length > 0 && <span className="dw-out-help">{`SVG : ${blockers.join(' · ')}`}</span>}
      {/* the link the browser clicks to save: kept by the card */}
      <a ref={link} className="dw-download" hidden aria-hidden="true" tabIndex={-1} />
    </OutputCard>
  );
}
