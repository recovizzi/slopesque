// ?kit: DropZone (an image dragged over it, shown here as forced states; a zone of sounds around a zone of images, each
// hinting only at what it takes), Thumb (sizes, shapes, with its remove
// button or its arrow back, around an Avatar: the profile photo) and the states of an empty (framed or not) or loading list.
import { useState } from 'react';
import { Avatar, Button, DropZone, EmptyState, Icon, LoadingState, Thumb, cls } from '../../../design';
import { useFileDrop } from '../../../design/hooks';
import { KitItem } from '../parts';

export const title = 'DropZone, Thumb, EmptyState, LoadingState';
export const order = 82;
const none = () => undefined;
const isSound = (f: File) => f.type.startsWith('audio/');
const isSoundType = (type: string) => type.startsWith('audio/');
const PIC =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect width='64' height='64' fill='%238b8bf0'/><circle cx='32' cy='32' r='16' fill='%23fff'/></svg>";

function HookZone() {
  const [name, setName] = useState('aucune image');
  const { over, bind } = useFileDrop({ onFile: f => setName(f.name) });
  return (
    <div className={cls('kit-drop', over && 'is-over')} {...bind}>
      useFileDrop : {over ? 'relâche pour déposer' : name}
    </div>
  );
}

export default function Drops() {
  return (
    <div className="kit-col">
      <div className="kit-row">
        <KitItem label="DropZone">
          <DropZone className="kit-drop" label="Dépose ton image" icon="file" onFile={none}>
            Glisse une image ici.
          </DropZone>
        </KitItem>
        <KitItem label="useFileDrop">
          <HookZone />
        </KitItem>
        <KitItem label="au survol">
          <DropZone className="kit-drop kit-drop-on" label="Dépose ton image" icon="file" onFile={none}>
            Glisse une image ici.
          </DropZone>
        </KitItem>
        <KitItem label="un son autour, une image dedans">
          <DropZone
            className="kit-drop"
            label="Dépose ton son"
            icon="music"
            accept={isSound}
            acceptType={isSoundType}
            onFile={none}
          >
            <DropZone className="kit-drop-in" label="Dépose ton image" icon="image" onFile={none}>
              Glisse un son ou une image ici.
            </DropZone>
          </DropZone>
        </KitItem>
      </div>
      <div className="kit-row">
        <KitItem label="sm">
          <Thumb src={PIC} size="sm" />
        </KitItem>
        <KitItem label="md, retirer">
          <Thumb src={PIC} onRemove={none} />
        </KitItem>
        <KitItem label="sm, remettre">
          <Thumb size="sm" onRestore={none}>
            <Icon name="imageOff" />
          </Thumb>
        </KitItem>
        <KitItem label="lg, contain">
          <Thumb src={PIC} size="lg" fit="contain" onRemove={none} />
        </KitItem>
        <KitItem label="round">
          <Thumb src={PIC} size="lg" shape="round" onRemove={none} />
        </KitItem>
        <KitItem label="Avatar (photo de profil)">
          <Thumb className="kit-photo" onRemove={none} removeLabel="Retirer la photo">
            <Avatar name="Léa" hue={222} photo={PIC} size="lg" />
          </Thumb>
        </KitItem>
      </div>
      <EmptyState icon="users" action={<Button size="sm">Créer un salon</Button>}>
        Aucun salon : ajoute une clé, ou crée un salon.
      </EmptyState>
      <EmptyState framed>Le sondage arrive…</EmptyState>
      <LoadingState>Connexion…</LoadingState>
    </div>
  );
}
