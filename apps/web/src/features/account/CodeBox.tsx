// A user code in its box: shown (or hidden behind dots, with an eye to show it), and a button to copy it.
import { Button, cls, IconButton, useCopy } from '../../design';

export function CodeBox({ code, hidden, onToggle }: { code: string; hidden?: boolean; onToggle?: () => void }) {
  const { state: copied, copy } = useCopy();
  const show = hidden === undefined || !hidden;
  return (
    <div className="code-box">
      <code className={cls('code-text', !show && 'is-hidden')}>{show ? code : code.replace(/[A-Z0-9]/g, '•')}</code>
      {onToggle && (
        <IconButton
          icon={show ? 'eyeOff' : 'eye'}
          size="sm"
          label={show ? 'Masquer le code' : 'Afficher le code'}
          title={show ? 'Masquer' : 'Afficher'}
          aria-pressed={show}
          onClick={onToggle}
        />
      )}
      <Button variant="ghost" size="sm" onClick={() => void copy(code)}>
        {copied === 'ok' ? 'Copié ✓' : copied === 'fail' ? 'Copie impossible' : 'Copier'}
      </Button>
    </div>
  );
}

/** A code, the old one or the new one, in a plain box (the confirmation). */
export const CodeShown = ({ code }: { code: string }) => (
  <div className="code-box is-old">
    <code className="code-text">{code}</code>
  </div>
);
