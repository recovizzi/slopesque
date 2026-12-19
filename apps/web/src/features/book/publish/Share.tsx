// A book online shared (book-publish « Partager après la publication »; F-145g, F-145i, F-007): its address read only
// (a plain field: never `mono`, which turns it to capitals), « Copier le lien », « Ouvrir » (a new tab of the browser),
// its QR code beside it, and « Envoyer le lien dans le chat »: a message of the link alone sent to the room's chat by
// the chat's own send path (`chat:send`, the server checks it and gives it to everyone), said done or refused, the
// chat's field left as it was; out of a room, the button says why it cannot (no chat line of its own: the chat's link
// preview shows the cover).
import { useState, type ReactNode } from 'react';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { Button, InputGroup, LinkButton, QrCode, Stack, TextInput, useCopy } from '../../../design';
import { loadQr } from '../../../lib/qr';
import { NO_ROOM_TO_SHARE, SENT_TO_CHAT } from './words';

// the code's library asked for as the publication loads, so that it is there when the code is drawn
void loadQr().catch(() => {});

/** « Copier le lien », then « Lien copié » (or the clipboard's refusal) for a moment. */
export function CopyLink({ url, quiet = false }: { url: string; quiet?: boolean }) {
  const { state, copy } = useCopy();
  return (
    <Button size="sm" variant={quiet ? 'ghost' : 'primary'} icon="copy" onClick={() => void copy(url)}>
      {state === 'ok' ? 'Lien copié' : state === 'fail' ? 'Copie refusée' : 'Copier le lien'}
    </Button>
  );
}

/** The link sent to the room's chat, alone: « Lien envoyé dans le chat », or the server's refusal. */
async function sendToChat(url: string) {
  const r = await request('chat:send', { text: url, replyTo: null, mentions: [] });
  const st = useStore.getState();
  if (r.ok) st.toast(SENT_TO_CHAT, 'ok');
  else st.fail(r.error);
}

export function ShareLink({ url, children }: { url: string; children?: ReactNode }) {
  const inRoom = useStore(s => s.room !== null);
  const [sending, setSending] = useState(false);
  const toChat = () => {
    setSending(true);
    void sendToChat(url).finally(() => setSending(false));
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
