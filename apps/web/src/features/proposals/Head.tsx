// The app's head (openspec: add-proposals-app, « Liste des propositions », « Export CSV »): its icon, « Propositions »
// and the room's name, and at the right « CSV », which downloads every proposition of the room
// (`slopesque-propositions-<salon>-<AAAA-MM-JJ>.csv`, csv.ts) and says how many in a Toast. Greyed with its reason
// when there is nothing to download or no server.
import { useRef } from 'react';
import type { MemberView } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { Button, cssVars, Icon } from '../../design';
import { saveAs } from '../draw/app/export/download';
import { appColor, appOf } from '../apps/registry';
import { csvName, toCsv } from './csv';
import { APP, WORDS } from './model';

interface Props {
  members: ReadonlyMap<string, MemberView>;
  /** The room has no proposition. */
  empty: boolean;
  online: boolean;
}

const app = appOf(APP);
const ICON = app ? cssVars({ c: appColor(app) }) : undefined;

export function Head({ members, empty, online }: Props) {
  const room = useStore(s => s.room?.room.name ?? '');
  const anchor = useRef<HTMLAnchorElement>(null);
  const reason = !online ? WORDS.offline : empty ? WORDS.nothingToExport : undefined;

  async function download() {
    const st = useStore.getState(),
      a = anchor.current;
    const r = await request('proposal:export', {});
    if (!r.ok || !a) return r.ok ? undefined : st.fail(r.error);
    const { rows } = r.value;
    const nameOf = (id: string | null) => (id ? (members.get(id)?.name ?? WORDS.former) : WORDS.former);
    saveAs(a, new Blob([toCsv(rows, nameOf)], { type: 'text/csv;charset=utf-8' }), csvName(room, new Date()));
    st.toast(
      `${rows.length} proposition${rows.length > 1 ? 's' : ''} exportée${rows.length > 1 ? 's' : ''} (CSV)`,
      'ok',
    );
  }

  return (
    <div className="proposal-top">
      <span className="proposal-icon" style={ICON} aria-hidden="true">
        <Icon name="bulb" />
      </span>
      <span className="proposal-titles">
        <strong className="proposal-title-app">{WORDS.app}</strong>
        <span className="proposal-room">{room}</span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        icon="download"
        className="proposal-csv"
        data-tip={reason ?? 'Télécharger toutes les propositions du salon (CSV)'}
        aria-label="Télécharger toutes les propositions (CSV)"
        aria-disabled={reason ? true : undefined}
        onClick={() => {
          if (!reason) void download();
        }}
      >
        CSV
      </Button>
      {/* the hidden link of the download (saveAs) */}
      <a ref={anchor} hidden />
    </div>
  );
}
