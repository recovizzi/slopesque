// A book online shared (book-publish « Partager après la publication »; F-145g, F-145i, F-007): its address read only
// (a plain field: never `mono`, which turns it to capitals), « Copier le lien », « Ouvrir » (a new tab of the browser),
// its QR code beside it, and « Envoyer le lien dans le chat »: the link written in the chat's field, ready to send,
// never sent from here (no chat line of its own: the chat's link preview shows the cover).
import type { ReactNode } from 'react';
import { useStore } from '../../../app/store';
import { Button, InputGroup, LinkButton, QrCode, Stack, TextInput, useCopy } from '../../../design';
import { loadQr } from '../../../lib/qr';
import { insertInChat } from '../../chat/insert';
import { IN_CHAT } from './words';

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

export function ShareLink({ url, children }: { url: string; children?: ReactNode }) {
  const toChat = () => {
    insertInChat(`${url} `);
    useStore.getState().toast(IN_CHAT);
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
          <Button variant="ghost" size="sm" icon="chat" onClick={toChat}>
            Envoyer le lien dans le chat
          </Button>
        </Stack>
        {children}
      </Stack>
    </div>
  );
}
