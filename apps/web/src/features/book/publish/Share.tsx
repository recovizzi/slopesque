// A book online shared (book-publish « Partager après la publication »; F-145g, F-145i, F-007): its address read only
// (a plain field: never `mono`, which turns it to capitals), « Copier le lien », « Ouvrir » (a new tab of the browser),
// its QR code beside it, and « Envoyer le lien dans le chat »: the book's card sent to the room's chat as my message
// (`book:send`: the server checks that the book is mine and online, writes the card and gives it to everyone;
// chat-line.tsx shows it), said done or refused, the chat's field left as it was; out of a room, the button says why
// it cannot.
import { useState, type ReactNode } from 'react';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { Button, InputGroup, LinkButton, QrCode, Stack, TextInput } from '../../../design';
import { loadQr } from '../../../lib/qr';
import { CopyLink } from '../CopyLink';
import { NO_ROOM_TO_SHARE, SENT_TO_CHAT } from './words';

// the code's library asked for as the publication loads, so that it is there when the code is drawn
void loadQr().catch(() => {});

/** The book's card sent to the room's chat: « Lien envoyé dans le chat », or the server's refusal. */
async function sendToChat(bookId: string) {
  const r = await request('book:send', { bookId });
  const st = useStore.getState();
  if (r.ok) st.toast(SENT_TO_CHAT, 'ok');
  else st.fail(r.error);
}

export function ShareLink({ url, bookId, children }: { url: string; bookId: string; children?: ReactNode }) {
  const inRoom = useStore(s => s.room !== null);
  const [sending, setSending] = useState(false);
  const toChat = () => {
    setSending(true);
    void sendToChat(bookId).finally(() => setSending(false));
  };
  return (
    <div className="mph-pub-share">
      <QrCode value={url} label="Code QR du livre" size={136} className="mph-pub-qr" />
      <Stack gap={3} className="mph-pub-side">
        <InputGroup addon="" icon="link" addonLabel="Lien">
          <TextInput value={url} readOnly aria-label="Adresse du livre" onFocus={e => e.currentTarget.select()} />
        </InputGroup>
        <Stack dir="row" wrap gap={2} align="center">
          <CopyLink url={url} />
          <LinkButton variant="ghost" size="sm" icon="external" href={url} external>
            Ouvrir
          </LinkButton>
          <Button
            variant="ghost"
            size="sm"
            icon="chat"
            busy={sending}
            busyText="Envoi…"
            blocked={inRoom ? null : NO_ROOM_TO_SHARE}
            onClick={toChat}
          >
            Envoyer le lien dans le chat
          </Button>
        </Stack>
        {children}
      </Stack>
    </div>
  );
}
