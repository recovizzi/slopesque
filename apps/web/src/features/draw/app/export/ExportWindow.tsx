// The export window (openspec add-draw-app, « Exporter et envoyer »): the preview, the format, the layers' count, then
// one card per output — the return path's first and in colour when the project came with one, the chat, the room's
// stickers and emoji, the downloads —, each with the weight measured on the real render. Outputs are listed here by
// kind of work: an animated project's cards send an animated WebP, its downloads are its own (outputs.ts).
import type { RefObject } from 'react';
import { FORMAT_NAMES, type FormatKey } from '@slopesque/draw';
import { Modal, ScrollArea, Stack } from '../../../../design';
import type { ReturnPath } from '../../../apps/open';
import type { DrawEditorHandle, DrawInfo } from '../../editor';
import { layersLabel } from '../model';
import { ChatCard, EmojiCard, ReturnCard, StickerCard } from './Cards';
import { DownloadCard } from './DownloadCard';
import { usePreview } from './usePreview';
import { useRunner } from './useRunner';

export interface ExportWindowProps {
  handle: RefObject<DrawEditorHandle | null>;
  name: string;
  info: DrawInfo;
  format: FormatKey;
  back: ReturnPath | null;
  onClose(): void;
}

export function ExportWindow({ handle, name, info, format, back, onClose }: ExportWindowProps) {
  const runner = useRunner();
  const preview = usePreview(handle);
  const card = { handle, name, info, ...runner };
  return (
    <Modal title="Exporter et envoyer" onClose={onClose} size="lg" className="dw-export" closeButton tone="glass">
      <div className="dw-export-grid">
        <div className="dw-export-side">
          <div className="dw-export-preview">{preview && <img src={preview} alt="Aperçu de l’export" />}</div>
          <p className="dw-export-meta">
            {info.width} × {info.height} · {FORMAT_NAMES[format]} · {layersLabel(info.layers)}
            {info.frames > 1 && ` · ${info.frames} images`}
          </p>
        </div>
        <ScrollArea className="dw-outs-area" viewClassName="dw-outs-view">
          <Stack className="dw-outs">
            {back && <ReturnCard {...card} back={back} onDone={onClose} />}
            <ChatCard {...card} />
            <StickerCard {...card} />
            <EmojiCard {...card} />
            <DownloadCard {...card} />
          </Stack>
        </ScrollArea>
      </div>
    </Modal>
  );
}
