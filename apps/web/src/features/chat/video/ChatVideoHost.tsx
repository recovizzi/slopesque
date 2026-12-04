// The chat's YouTube player, once for the panel (openspec: fix-chat-youtube, design.md decision 4; mounted in App
// beside the image viewer): the frame of the server's player page, rendered into the block that moves to its
// message's place (dock.ts), and parked out of view when the place is gone (drawer closed, another tab, the chat
// moved). It closes when its room is no longer shown or its message is gone. Its sound source: source.ts.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../../app/store';
import { parkRef, videoBlock } from './dock';
import { useVideoSource } from './source';
import { useChatVideo } from './store';

export function ChatVideoHost() {
  const video = useChatVideo(s => s.video);
  const here = useStore(
    s => !!video && s.room?.room.key === video.room && s.room.chat.messages.some(m => m.id === video.msg),
  );
  const live = here ? video : null;
  useEffect(() => {
    if (video && !here) useChatVideo.getState().close();
  }, [video, here]);
  const frame = useRef<HTMLIFrameElement>(null);
  useVideoSource(live, frame);
  return (
    <>
      <div className="chat-video-park" inert ref={parkRef} />
      {live &&
        createPortal(
          <iframe
            key={`${live.room}:${live.msg}`}
            ref={frame}
            className="chat-video-frame"
            src={live.src}
            title={live.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />,
          videoBlock(),
        )}
    </>
  );
}
