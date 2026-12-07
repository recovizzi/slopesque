// Settings → Extension → « Son de Slopesque » (openspec add-sound-player, « Réglages du son »), always there, whatever
// plays: the master volume laid flat with its mute (the value in red while muted), « Afficher le lecteur dans
// l'en-tête » (a switch, on by default), the access to every site the Navigateur's sound needs (given, or a button to give
// it: the Navigateur's own request), the games' sound effects (soon: SON-002), a switch greyed out.
import { Badge, Button, Field, IconButton, Note, Switch, VolumeGauge } from '../../design';
import { useSitesAccess } from '../../app/site-access';
import { inExtension } from '../../lib/ext';
import { askSitesAccess } from '../../lib/site-access';
import { useSound } from './store';

function SitesAccess() {
  const given = useSitesAccess();
  if (!inExtension()) return <Note>Seulement dans l’extension.</Note>;
  return (
    <div className="snd-set-access">
      {given ? (
        <Badge tone="ok" icon="check">
          Accès aux sites accordé
        </Badge>
      ) : (
        <Badge tone="neutral">Accès aux sites non accordé</Badge>
      )}
      <span>
        {given
          ? 'Le lecteur voit et règle le son des pages ouvertes.'
          : 'Sans lui, le son des pages ouvertes n’est ni vu ni réglé.'}
      </span>
      {!given && (
        <Button variant="ghost" size="sm" icon="globe" onClick={() => void askSitesAccess()}>
          Autoriser l’accès aux sites
        </Button>
      )}
    </div>
  );
}

export function SoundSettings() {
  const { volume, muted, player } = useSound(s => s.settings),
    { setVolume, toggleMute, setPlayer } = useSound.getState();
  return (
    <div className="snd-settings">
      <Field
        as="div"
        label="Son de Slopesque"
        help="Un seul volume pour tout ce que joue l’extension : les sites du Navigateur, les applications, les jeux. Gardé sur cet appareil ; couper le son garde le volume pour son retour."
      >
        <div className="snd-set-row">
          <IconButton
            icon={muted || volume === 0 ? 'volumeOff' : volume < 50 ? 'volumeLow' : 'volume'}
            label={muted ? 'Rétablir le son de Slopesque' : 'Couper le son de Slopesque'}
            pressed={muted}
            onClick={toggleMute}
          />
          <VolumeGauge
            className="snd-set-gauge"
            orientation="horizontal"
            label="Volume de Slopesque"
            value={volume}
            muted={muted}
            onChange={setVolume}
          />
        </div>
      </Field>
      <Switch label="Afficher le lecteur dans l’en-tête" checked={player} onChange={setPlayer} />
      <Note>
        Il prend la place du titre après 3 s de son continu, et s’en va 20 s après la fin du son. Sans lui, le son se
        règle ici.
      </Note>
      <Field as="div" label="Son des sites du Navigateur">
        <SitesAccess />
      </Field>
      <Switch label="Effets sonores des jeux (bientôt)" checked disabled />
    </div>
  );
}
