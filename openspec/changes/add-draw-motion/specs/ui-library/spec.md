## ADDED Requirements

### Requirement: Ton du verre : sombre et givré
La bibliothèque SHALL offrir deux **tons** de verre : **sombre** (le défaut, celui de la visionneuse et de l'éditeur du
Dessin aujourd'hui) et **givré** (une teinte claire `#f7f7f9` à 78 %, la frise à 90 %, une encre `#16161a`, un texte
secondaire `#3c3c46`, une bordure intérieure sombre et légère avec un liseré clair en haut, un flou de 16 px, un survol à
10 % d'encre, l'ombre portée des barres). Un ton MUST être porté par des **jetons** (`--glass-tint`, `--glass-ink`,
`--glass-muted`, l'opacité, le flou, la bordure, le survol), posés sur la racine (sombre) et redéfinis par
`[data-glass='frost']` sur un ancêtre ; les pièces de verre (`Glass`, `.glass`, `.glass-tone` et tout ce qui les
utilise) les **lisent** sans les reposer. **`--glass-ink`** (l'encre du verre : texte, icônes, lignes) MUST remplacer
`--on-color` partout où celui-ci voulait dire « l'encre du verre » ; `--on-color` reste l'encre sur un fond coloré. Un
**contexte** de ton (`GlassTone`) posé par une interface (l'éditeur du Dessin) MUST être suivi par ce qui en sort dans le
document (`Floating`, `Menu` et `Modal` en ton verre) : ils prennent le même ton. Sans contexte, le verre est sombre.
L'outil actif, un choix ou un bouton enfoncé restent à l'**accent** et `--accent-text` dans les deux tons. Aucune
couleur n'est écrite hors des jetons. La page `?kit` MUST montrer, dans les deux tons, une barre d'outils, un bouton
enfoncé, un `Segmented`, un menu ouvert, une fenêtre et un fil d'Ariane, sur un fond clair, un fond sombre et une photo.

#### Scenario: Un menu ouvert depuis une interface givrée
- **WHEN** une interface au ton givré ouvre un `Menu` en ton verre (rendu dans `<body>`)
- **THEN** le menu est givré : fond clair, libellés sombres ; ouvert depuis la visionneuse, il reste sombre

### Requirement: Verre lisible sur tout fond
Le verre SHALL rester lisible sur le **pire fond** possible (un dessin blanc pur ou noir pur) : le texte à **4,5:1** au
moins, une icône à **3:1**. Le verre **sombre** MUST être durci pour cela : son opacité à **82 %** (au lieu de 72 %) et
son texte secondaire à **90 %** de son encre (au lieu de 86 %) ; le givré tient ces seuils par ses jetons. Sous
`prefers-reduced-transparency: reduce` et sous `prefers-contrast: more`, le verre MUST être **opaque et sans flou**, dans
les deux tons ; sans `backdrop-filter`, il est opaque, comme aujourd'hui. Un texte ou une icône posés sur un fond
d'**accent** MUST lire `--accent-text` (jamais `--on-color`) : le bouton `xs` enfoncé (`.btn.xs[aria-pressed='true']`)
et le bouton principal posé sur le verre en sont corrigés, dans les deux tons.

#### Scenario: Un dessin blanc
- **WHEN** une barre de verre sombre est posée sur une planche blanche
- **THEN** son texte a un contraste d'au moins 4,5:1 et ses icônes secondaires d'au moins 3:1

#### Scenario: Moins de transparence
- **WHEN** le système demande de réduire la transparence
- **THEN** les barres de verre, sombres ou givrées, sont opaques et ne floutent plus ce qui est dessous

#### Scenario: Un petit bouton enfoncé en thème sombre
- **WHEN** un `Button` `xs` est enfoncé en thème sombre (l'accent clair)
- **THEN** son libellé est à la couleur `--accent-text`, lisible sur l'accent

### Requirement: Fil d'Ariane
La bibliothèque SHALL offrir `Breadcrumb` : une suite de maillons (le premier précédé de « ‹ »), le dernier étant le
niveau courant (non cliquable, `aria-current="location"`), dans une barre de verre de la hauteur d'un habillage, et une
place pour une action principale à sa suite (le Dessin y met « ✓ Appliquer »). Un clic sur un maillon MUST appeler son
rappel avec son rang. **Compact** (un panneau étroit), il MUST ne montrer que « ‹ » et le niveau courant, suivis de
points de niveau (●●○ : les niveaux ouverts pleins), le maillon « ‹ » remontant d'un niveau ; les noms complets restent
annoncés aux lecteurs d'écran. Il MUST se poser dans les deux tons de verre. La page `?kit` MUST le montrer, normal et
compact.

#### Scenario: Remonter de deux niveaux
- **WHEN** un `Breadcrumb` « ‹ Projet › Personnage › Bouche » reçoit un clic sur « Projet »
- **THEN** son rappel reçoit le rang 0

## MODIFIED Requirements

### Requirement: Contrôles sur le verre
La bibliothèque SHALL rendre lisible, **dans les deux thèmes** de la page et **les deux tons** du verre (sombre,
givré), tout ce qui s'ouvre ou se pose **dans une surface de verre** (`tone="glass"` : la barre d'outils du Dessin, ses
barres d'options, ses panneaux), par **une seule règle**, pas bouton par bouton : un `Menu`, un `Popover`, une
`Toolbar`, un `Segmented`, un `IconButton` ou un `Button` posés sur le verre (ou ouverts depuis lui) MUST lire leurs
couleurs du verre et de son ton (le fond du verre comme les barres, l'encre du verre pour le texte et les icônes,
bordure et survol légers) et non de la surface de la page ; un bouton **enfoncé** (`pressed`) ou un choix actif sur le
verre MUST être à l'**accent** (`--accent`, son icône en `--accent-text`), comme l'outil actif, jamais un fond blanc.
Hors du verre, rien ne change. La page `?kit` MUST montrer, en clair et en sombre, et dans les deux tons, un menu ouvert
depuis une barre de verre et un bouton enfoncé sur le verre.

#### Scenario: Un menu ouvert depuis le verre, en thème clair
- **WHEN** une `Toolbar tone="glass"` au ton sombre ouvre un `Menu` en thème clair
- **THEN** le menu a le fond sombre du verre et des libellés clairs ; un `Menu` ouvert hors du verre garde la surface
  claire

#### Scenario: Un bouton enfoncé sur le verre
- **WHEN** un `IconButton` `pressed` est posé dans une barre de verre, sombre ou givrée
- **THEN** son fond est l'accent et son icône `--accent-text`
