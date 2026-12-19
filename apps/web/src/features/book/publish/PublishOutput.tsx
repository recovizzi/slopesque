// « Publier en ligne » (openspec add-book-app, book-publish; spec F-145…F-149b): by the open book's state of
// publication — never published, or offline since (the name of its address, checked as it is typed, « Publier » or
// « Publier de nouveau »: the former name taken again while it is free); online, or changed since (its copy shared,
// « Republier », « Prolonger », « Retirer… ») —; while it goes, its progress with « Annuler »; a failure said with
// « Réessayer »; the weight and the quota said before anything is sent; then « Mes livres en ligne ». Greyed with its
// reason when the publication cannot be opened (hosting.ts); a connection lost on the way leaves an upload going (its
// files go over HTTP), its actions waiting for the server.
import { publishStateOf, type Presentation } from '@slopesque/book';
import { BOOK_ERRORS, bookQuotaError, bookWeightError, type BookHosting } from '@slopesque/shared';
import { useState } from 'react';
import { Badge, Button, Icon, Meter, Note, Stack, useNow } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { useFinish } from '../finish/context';
import type { Weigh } from '../finish/weights';
import { setBook } from '../session/structure';
import { useStudio } from '../session/state';
import { booksDomain, useBookHosting, usePublishReason } from './hosting';
import { MyBooks } from './MyBooks';
import { NameField } from './NameField';
import { OnlineCopy } from './OnlineCopy';
import { useMyBooks } from './useMyBooks';
import { useNameCheck } from './useNameCheck';
import { usePublishing, type PublishRun } from './usePublishing';
import { booksOnline, KEEP_OPEN, NAME_FIRST, offlineSince, preparing, sending } from './words';

function Progress({ run, onCancel }: { run: PublishRun; onCancel(): void }) {
  const [text, value] =
    run.kind === 'sending'
      ? [sending(run.sent, run.total), run.total ? run.sent / run.total : 0]
      : run.kind === 'preparing'
        ? [preparing(run.done, run.total), run.total ? run.done / run.total : 0]
        : ['', 0];
  return (
    <div className="mph-making" role="status">
      <p className="mph-making-line">{text}</p>
      <Meter value={value} size="md" label="Publication" />
      <Note>{KEEP_OPEN}</Note>
      <span>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Annuler
        </Button>
      </span>
    </div>
  );
}

function Publication({ hosting, weigh, reason }: { hosting: BookHosting; weigh: Weigh; reason: string | null }) {
  const finish = useFinish();
  const book = useStudio(s => s.book);
  // the clock of the minute, read again after « Prolonger » or « Retirer… » (the copy's end is then this instant)
  const [moment, setMoment] = useState(0);
  const now = Math.max(useNow(60_000), moment);
  const after = (done: Promise<boolean>) => done.finally(() => setMoment(Date.now()));
  const my = useMyBooks();
  const [typed, setTyped] = useState(() => book.publish?.name ?? book.slug);
  const { check, recheck } = useNameCheck(typed, book.publish?.bookId ?? null);
  const pub = usePublishing({ hosting, onOnline: my.put, onTurn: recheck });
  const state = publishStateOf(book.publish, book.updatedAt, now);
  const quality = book.presentation.textureQuality;
  const estimate = weigh().publish;
  const domain = booksDomain(hosting) ?? hosting.origin;

  const heavy = estimate > hosting.maxBytes ? bookWeightError(estimate, hosting.maxBytes) : null;
  const mine = my.books;
  const known = mine?.some(b => b.bookId === book.publish?.bookId) ?? false;
  const quota = mine && !known && mine.length >= hosting.bookLimit ? bookQuotaError(hosting.bookLimit) : null;
  const asking = state === 'draft' || state === 'expired' || pub.turn !== null;
  const blocked = reason ?? heavy ?? quota ?? (asking && check.kind !== 'free' ? NAME_FIRST : null);
  const setQuality = (q: Presentation['textureQuality']) =>
    setBook(finish.session, { presentation: { ...book.presentation, textureQuality: q } });
  const failed = pub.run.kind === 'failed' ? pub.run : null;
  const copy = book.publish;

  return (
    <div className="mph-out-body mph-publish">
      {reason && <Note tone="pending">{reason}</Note>}
      {pub.busy ? (
        <Progress run={pub.run} onCancel={pub.cancel} />
      ) : (
        <>
          {!asking && copy && (
            <OnlineCopy
              publish={copy}
              title={book.title}
              slug={book.slug}
              changed={state === 'published-dirty'}
              now={now}
              hosting={hosting}
              entry={mine?.find(b => b.bookId === copy.bookId) ?? null}
              count={mine?.length ?? null}
              blocked={reason ?? heavy}
              onRepublish={() => pub.publish(copy.name)}
              onExtend={() => after(my.extend(copy.bookId))}
              onRemove={() => after(my.remove(copy.bookId))}
            />
          )}
          {asking && (
            <>
              {state === 'expired' && copy && (
                <div>
                  <Badge tone="neutral" icon="globe">
                    {offlineSince(copy.expiresAt)}
                  </Badge>
                </div>
              )}
              <NameField
                domain={domain}
                typed={typed}
                onType={setTyped}
                check={check}
                fixed={state === 'expired' && pub.turn === null}
              />
              <Stack as="p" dir="row" gap={1} align="center" className="mph-out-small">
                <Icon name="check" size={12} />
                <span>
                  {formatBytes(estimate)} sur {formatBytes(hosting.maxBytes)} permis
                  {mine && ` · ${booksOnline(mine.length, hosting.bookLimit)}`} · en ligne {hosting.lifetimeDays} jours,
                  prolongeables.
                </span>
              </Stack>
            </>
          )}
          {heavy && (
            <Note tone="danger" as="div">
              {heavy}{' '}
              {quality === 'hd' && (
                <Button size="sm" variant="ghost" onClick={() => setQuality('standard')}>
                  Passer en Standard ({formatBytes(weigh('standard').publish)})
                </Button>
              )}
            </Note>
          )}
          {quota && <Note tone="danger">{quota}</Note>}
          {failed && (
            <Note tone="danger" as="div" className="mph-pub-failed">
              {failed.message}{' '}
              {failed.retry && (
                <Button size="sm" variant="ghost" onClick={pub.retry}>
                  Réessayer
                </Button>
              )}
            </Note>
          )}
          {asking && (
            <div className="mph-out-actions">
              <Button icon="globe" blocked={blocked} onClick={() => pub.publish(check.name)}>
                {state === 'expired' ? 'Publier de nouveau' : state === 'draft' ? 'Publier' : 'Republier'}
              </Button>
            </div>
          )}
        </>
      )}
      <MyBooks
        mine={my.mine}
        lifetimeDays={hosting.lifetimeDays}
        onExtend={id => after(my.extend(id))}
        onRemove={id => after(my.remove(id))}
        onReload={my.reload}
      />
    </div>
  );
}

export function PublishOutput({ weigh }: { weigh: Weigh }) {
  const reason = usePublishReason();
  const hosting = useBookHosting();
  if (!hosting)
    return (
      <div className="mph-out-body">
        <Note tone="pending">{reason ?? BOOK_ERRORS.off}</Note>
      </div>
    );
  return <Publication hosting={hosting} weigh={weigh} reason={reason} />;
}
