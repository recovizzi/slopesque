// An element that takes an image file dropped on it, and shows a dashed hint over itself while one is dragged over
// (`.drop-hint`; the zone `.is-drop` meanwhile): the chat's messages, a Poll's choice, the Stickers et emoji app (several
// files at once). Props: `onFile` (the first file) or `onFiles` (all of them), `label` (the hint's text: « Dépose ton
// image »), `icon`, `enabled`, `contain` (stops the events: a zone inside another one wins), `accept` (an image by
// default), `acceptType` (the dragged files it shows its hint for, by their type: an image's by default, any with an
// `accept` of its own; a drag it refuses goes to a zone around it that takes it, like the book's studio around its
// page's editor; a drop a part inside cancelled for itself — a text being written — is left to it), `as` (div,
// li), `className`, children. CSS custom properties, set on the zone's own class: `--drop-inset`
// (the hint's distance to the edge: 6px), `--drop-text` (the hint's text size: the zone's). The drop logic is
// `useFileDrop` (hooks.ts). Sheet: drop-zone.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { useFileDrop, type FileDropOptions } from '../hooks';
import { Icon, type IconName } from '../primitives/Icon';

export interface DropZoneProps extends FileDropOptions {
  label: string;
  icon?: IconName;
  as?: 'div' | 'li' | 'section';
  className?: string;
  children?: ReactNode;
}

export function DropZone({ label, icon, as: Tag = 'div', className, children, ...options }: DropZoneProps) {
  const { over, bind } = useFileDrop(options);
  return (
    <Tag className={cls('drop-zone', over && 'is-drop', className)} data-dropzone {...bind}>
      {children}
      <span className="drop-hint" aria-hidden="true">
        {icon && <Icon name={icon} />}
        {label}
      </span>
    </Tag>
  );
}
