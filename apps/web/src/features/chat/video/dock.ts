// The block the chat's YouTube player lives in (openspec: fix-chat-youtube, design.md decision 4). Made once outside
// React — ChatVideoHost renders the frame into it by a portal, so React never takes it out of a message itself — it
// stands in its message's place while that place is shown, else in the park (out of view, never `display: none`: the
// video plays on). Moved with Element.moveBefore (Chrome 133, Firefox 144): the frame is not loaded again; elsewhere
// it is (the video starts again). A place leaving moves it out before React removes the place (its ref's cleanup).
let block: HTMLDivElement | null = null,
  place: HTMLElement | null = null,
  park: HTMLElement | null = null;

/** The block (made at the first call). */
export function videoBlock(): HTMLDivElement {
  if (!block) {
    block = document.createElement('div');
    block.className = 'chat-video-block';
  }
  return block;
}

/** Puts the block where it belongs now: the place, else the park, else nowhere. */
function settle() {
  const b = videoBlock(),
    to = place ?? park;
  if (!to) return b.remove();
  if (b.parentNode === to) return;
  if ('moveBefore' in to && b.isConnected && to.isConnected)
    try {
      return to.moveBefore(b, null);
    } catch {
      /* not movable that way: appended (the frame loads again) */
    }
  to.append(b);
}

/** The ref of the message's place (stable: a new function would move the block out and back at each render). */
export const placeRef = (el: HTMLElement | null) => {
  if (!el) return;
  place = el;
  settle();
  return () => {
    if (place !== el) return;
    place = null;
    settle();
  };
};

/** The ref of the park (ChatVideoHost's, once for the panel). */
export const parkRef = (el: HTMLElement | null) => {
  if (!el) return;
  park = el;
  settle();
  return () => {
    if (park !== el) return;
    park = null;
    settle();
  };
};
