// « Ce qui joue » (openspec add-sound-player, « Ce qui joue »): under the player's pill, opened by hovering its
// Play/Pause button — every source with its app's disc (icon, colour), what plays and where (« Navigateur · site »,
// « en pause »), its bars while it plays and its own Play or Pause; « Tout mettre en pause » at the bottom. Even with a
// single source. Its owner (SoundPlayer) opens and closes it.
import { Button, cls, cssVars, Equalizer, Icon, IconButton } from '../../design';
import { ownerLook } from './owner';
import { useSound, type MediaSource } from './store';

function SourceRow({ s, muted }: { s: MediaSource; muted: boolean }) {
  const look = ownerLook(s.owner),
    on = s.state === 'playing';
  return (
    <li className={cls('snd-src', !on && 'is-paused')}>
      <span className="snd-src-ico" style={look.color ? cssVars({ c: look.color }) : undefined}>
        <Icon name={look.icon} />
      </span>
      <span className="snd-src-text">
        <b>{s.title}</b>
        <small>
          {s.detail}
          {on ? '' : s.state === 'ended' ? ' · fini' : ' · en pause'}
        </small>
      </span>
      {on && <Equalizer on muted={muted} />}
      <IconButton
        size="sm"
        shape="round"
        icon={on ? 'pause' : 'playSm'}
        label={`${on ? 'Mettre en pause' : 'Reprendre'} : ${s.title}`}
        onClick={() => (on ? s.pause() : s.play())}
      />
    </li>
  );
}

export function SoundMenu() {
  const sources = useSound(s => s.sources),
    muted = useSound(s => s.settings.muted),
    pauseAll = useSound(s => s.pauseAll);
  const n = sources.length;
  return (
    <div className="snd-menu" role="dialog" aria-label="Ce qui joue">
      <div className="snd-menu-head">
        <span>Ce qui joue</span>
        <small>{n > 1 ? `${n} sources` : n ? '1 source' : ''}</small>
      </div>
      {n ? (
        <ul className="snd-src-list">
          {sources.map(s => (
            <SourceRow key={s.id} s={s} muted={muted} />
          ))}
        </ul>
      ) : (
        <p className="snd-menu-empty">Plus rien ne joue.</p>
      )}
      <div className="snd-menu-foot">
        <Button
          variant="ghost"
          size="sm"
          icon="pause"
          disabled={!sources.some(s => s.state === 'playing')}
          onClick={pauseAll}
        >
          Tout mettre en pause
        </Button>
      </div>
    </div>
  );
}
