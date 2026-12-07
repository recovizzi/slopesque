// The confirmations of the applications mode (openspec add-personal-apps, « Fermer une application »): closing an app
// (what it loses), and opening a 6th (the one opened first closed for it). Windows of the library (ConfirmDialog).
import { ConfirmDialog, cssVars, Icon } from '../../design';
import { appColor, findApp, type AppDef } from './catalog';
import { useApps } from './store';

const AppMark = ({ app, out }: { app: AppDef; out?: boolean }) => (
  <div className={out ? 'confirm-app is-out' : 'confirm-app'}>
    <span className="app-ico" style={cssVars({ c: appColor(app) })}>
      <Icon name={app.icon} />
    </span>
    <span>{app.name}</span>
  </div>
);

export function AppDialogs() {
  const ask = useApps(s => s.ask),
    { accept, cancel } = useApps.getState();
  const app = ask && findApp(ask.id);
  if (!ask || !app) return null;
  if (ask.kind === 'close')
    return (
      <ConfirmDialog
        title={`Fermer « ${app.name} » ?`}
        confirm="Fermer"
        className="apps-confirm"
        subject={
          <div className="confirm-apps">
            <AppMark app={app} />
          </div>
        }
        onConfirm={accept}
        onCancel={cancel}
      >
        {app.lost}
      </ConfirmDialog>
    );
  const old = findApp(ask.oldest);
  if (!old) return null;
  return (
    <ConfirmDialog
      title={`Ouvrir « ${app.name} » ?`}
      confirm="Fermer et ouvrir"
      tone="primary"
      className="apps-confirm"
      subject={
        <div className="confirm-apps">
          <AppMark app={old} out />
          <span className="confirm-arrow" aria-hidden="true">
            →
          </span>
          <AppMark app={app} />
        </div>
      }
      onConfirm={accept}
      onCancel={cancel}
    >
      Fermer « {old.name} », la plus ancienne, pour ouvrir « {app.name} » ? 5 applications restent ouvertes au plus : ce
      qu’elle garde sera perdu.
    </ConfirmDialog>
  );
}
