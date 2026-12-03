## ADDED Requirements

### Requirement: Bouton à bascule
Un bouton d'icône (`IconButton`) MUST pouvoir être une **bascule** (`pressed`) : `aria-pressed` vrai ou faux, et une
teinte d'accent quand il est enfoncé (la marque gras présente au curseur). La page `?kit` MUST montrer ses deux états.

#### Scenario: Une bascule enfoncée
- **WHEN** un `IconButton` reçoit `pressed`
- **THEN** il porte `aria-pressed="true"` et la teinte d'accent ; sans `pressed`, aucun `aria-pressed`

### Requirement: Menu à droite et raccourcis
Un `Menu` MUST pouvoir s'ouvrir **à droite** de son bouton (`side="right"`, son haut aligné sur celui du bouton : la
barre d'outils verticale), et une entrée (`MenuItem`) montrer son **raccourci** clavier à droite (`keys`, dans un
`<kbd>`). Un menu MUST prendre la largeur de ses entrées, chacune sur une ligne, quelle que soit la largeur de son
bouton. La page `?kit` MUST les montrer.

#### Scenario: Le menu des listes
- **WHEN** le bouton Listes de la barre verticale ouvre son menu
- **THEN** le menu est à droite du bouton, et « Liste à puces » montre son raccourci « - » à droite

### Requirement: Fenêtre de lecture
La bibliothèque MUST offrir une grande fenêtre de lecture (`Reader`) : sur la `Lightbox` (fond assombri, Échap, clic
à côté, focus gardé et rendu), une feuille de 760 px au plus centrée, une **tête** (son contenu et ✕), un **corps** qui
défile (`ScrollArea`) et un **pied** (ses actions). À 360 px elle prend toute la largeur. La page `?kit` MUST la
montrer.

#### Scenario: Fermer par Échap
- **WHEN** la fenêtre de lecture est ouverte et Échap est pressée
- **THEN** elle se ferme et le focus revient au bouton qui l'a ouverte
