// The image viewer (openspec: add-image-viewer), mounted once by the shell over everything under the panel's header (a
// Lightbox in `.main`: the left drawer and the activity dimmed): the picture of a source (sources.ts — the chat's
// pictures: chat-source.tsx; a proposition's: proposals/picture.tsx), which renders its own viewer in a ViewerFrame;
// this host names none. A new picture is a viewer afresh (its view, its fields).
import { Fragment } from 'react';
import { renderViewed, useViewer } from './sources';

export function ImageViewer() {
  const target = useViewer(s => s.target);
  if (!target) return null;
  return (
    <Fragment key={`${target.room}:${target.source}:${JSON.stringify(target.key)}`}>{renderViewed(target)}</Fragment>
  );
}
