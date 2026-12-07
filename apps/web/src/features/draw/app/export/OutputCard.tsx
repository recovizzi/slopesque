// One output of the export window: its title and what it is (size, count), its button, its fields, and the weight
// measured on the real render against the server's limit (a bar: green while it fits, orange past it, when the server
// will lighten the picture). The forward output (the return path's) is the one in colour. A reason (a full room, no
// room) greys the button and is said under the title.
import type { ReactNode } from 'react';
import { Button, cls, Icon, Meter, Note, Stack, type IconName } from '../../../../design';
import { kilo, RENDER_FAILED } from './outputs';
import type { Render } from './useRender';

export interface OutputCardProps {
  title: string;
  /** The return path's icon. */
  icon?: IconName;
  help?: string;
  /** The return path's: first, in colour. */
  forward?: boolean;
  action: string;
  onAction(): void;
  /** This card is waiting for the server. */
  busy?: boolean;
  /** Another card is: nothing starts at once twice. */
  locked?: boolean;
  /** Nothing to send yet (a field to fix): the button greyed, the field says why. */
  disabled?: boolean;
  /** Why the output cannot be made (said under the title, the button greyed). */
  reason?: string;
  /** What the output sends, measured: absent for a card with no weight to show. */
  render?: Render;
  /** The server's weight limit (bytes). */
  limit?: number;
  /** An error from the last try, kept on the card. */
  error?: string;
  children?: ReactNode;
}

export function OutputCard(p: OutputCardProps) {
  const r = p.render;
  const size = r?.state === 'done' ? r.blob.size : r?.state === 'estimated' ? r.bytes : null;
  const about = r?.state === 'estimated' ? '≈ ' : '';
  const failed = p.render?.state === 'failed';
  const over = size !== null && p.limit !== undefined && size > p.limit;
  return (
    <Stack as="section" gap={3} className={cls('dw-out', p.forward && 'is-forward')} aria-label={p.title}>
      <Stack dir="row" justify="between" align="start">
        <Stack gap={1} className="dw-out-text">
          <h3 className="dw-out-title">
            {p.icon && <Icon name={p.icon} size={18} />}
            {p.title}
          </h3>
          {p.help && <span className="dw-out-help">{p.help}</span>}
        </Stack>
        <Button
          size="sm"
          variant={p.forward ? 'primary' : 'ghost'}
          busy={p.busy}
          busyText="Envoi…"
          disabled={p.disabled || Boolean(p.reason) || failed || p.locked || p.render?.state === 'pending'}
          onClick={p.onAction}
        >
          {p.action}
        </Button>
      </Stack>
      {p.reason && (
        <Note tone="alert" size="sm">
          {p.reason}
        </Note>
      )}
      {p.children}
      {failed && (
        <Note tone="danger" size="sm">
          {RENDER_FAILED}
        </Note>
      )}
      {p.render && p.limit !== undefined && !failed && (
        <Stack dir="row" align="center" className="dw-meter">
          <div className="dw-meter-bar">
            <Meter value={size === null ? 0 : size / p.limit} tone={over ? 'warn' : 'ok'} size="sm" label="Poids" />
          </div>
          <span className="dw-meter-weight">
            {size === null ? '…' : `${about}${kilo(size)} / ${kilo(p.limit)}`}
            {over && ' · le serveur l’allégera'}
          </span>
        </Stack>
      )}
      {p.error && (
        <Note tone="danger" size="sm">
          {p.error}
        </Note>
      )}
    </Stack>
  );
}
