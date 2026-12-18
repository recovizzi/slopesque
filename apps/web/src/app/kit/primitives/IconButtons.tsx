// ?kit: IconButton, in its sizes (lg: an overlay's, with the others in « Habillage »); greyed (disabled, blocked with its reason); a toggle (pressed); a colour tool (swatch: its colour, or none); round, on the glass surface (over a dark sample), with the library's tooltip.
import { IconButton } from '../../../design';
import { KitItem } from '../parts';

export const title = 'IconButton';
export const order = 20;

export default function IconButtons() {
  return (
    <>
      <div className="kit-row">
        <IconButton icon="sidebar" label="Joueurs" />
        <IconButton icon="close" label="Fermer" />
        <IconButton icon="send" label="Envoyer" />
        <IconButton icon="close" label="Fermer" size="sm" />
        <IconButton icon="crown" label="Donner le rôle d'hôte" size="sm" />
        <KitItem label="désactivé, bloqué (avec sa raison)">
          <IconButton icon="chevronLeft" label="Précédent" tip disabled />
          <IconButton icon="chevronRight" label="Suivant" tip blocked="Déjà au dernier." />
        </KitItem>
        <KitItem label="bascule : enfoncée, relâchée">
          <IconButton icon="bold" label="Gras" tip pressed />
          <IconButton icon="italic" label="Italique" tip pressed={false} />
        </KitItem>
        <KitItem label="outil de couleur : sa couleur, aucune">
          <IconButton icon="textColour" label="Couleur du texte" size="sm" tip swatch="var(--danger)" />
          <IconButton icon="highlight" label="Surligner" size="sm" tip swatch={null} />
        </KitItem>
        <KitItem label="rond, infobulle de la bibliothèque">
          <IconButton icon="send" label="Envoyer" shape="round" tip />
        </KitItem>
      </div>
      <div className="kit-row kit-dark">
        <KitItem label="glass, rond">
          <IconButton icon="close" label="Fermer" shape="round" tone="glass" tip />
        </KitItem>
        <KitItem label="glass">
          <IconButton icon="copy" label="Copier l'image" tone="glass" tip />
        </KitItem>
        <KitItem label="glass, outil de couleur">
          <IconButton icon="textColour" label="Couleur du texte" tone="glass" tip swatch="var(--accent)" />
        </KitItem>
        <KitItem label="glass, rond, lg (36 px)">
          <IconButton icon="eraser" label="Gomme" size="lg" shape="round" tone="glass" tip />
        </KitItem>
      </div>
    </>
  );
}
