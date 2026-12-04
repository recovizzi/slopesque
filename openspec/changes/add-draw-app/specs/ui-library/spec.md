## ADDED Requirements

### Requirement: Icônes du Dessin
La bibliothèque MUST offrir les icônes du Dessin (outils, genres de calque, types de point, combinaisons, couleurs,
grille, animation…), dessinées comme les autres (24 × 24, trait `currentColor` de 2 px), dans leur propre fichier, et
connues de `Icon` par leur nom. La page `?kit` MUST les montrer toutes, avec leur nom.

#### Scenario: Une icône d'outil
- **WHEN** un bouton porte `icon="eraser"`
- **THEN** il montre la gomme, à la couleur du texte du bouton

### Requirement: Sélecteur de couleur
La bibliothèque MUST offrir `ColorPicker` : un carré saturation / valeur, un curseur de teinte, un curseur d'opacité
(facultatif) et un champ hexa (`#rrggbb` ou `#rrggbbaa`), contrôlé par son parent (`value`, `onChange`). Au clavier,
chaque partie MUST se régler par les flèches (Maj : par grands pas) et porter un nom accessible et sa valeur ; un code
invalide MUST être signalé et ignoré. Ses couleurs de dessin (le carré, les curseurs, le damier) MUST venir de la
valeur ou des jetons, jamais d'une couleur écrite en dur. Sa feuille est celle de la bibliothèque (aucun style injecté).
La page `?kit` MUST le montrer, avec et sans opacité, en clair et en sombre.

#### Scenario: Taper un code
- **WHEN** on écrit `#ff8800` dans son champ
- **THEN** le carré, la teinte et l'aperçu passent à cet orange, et `onChange` reçoit `#ff8800ff`

### Requirement: Interrupteur
La bibliothèque MUST offrir `Switch` : un interrupteur (`role="switch"`, `aria-checked`), son libellé cliquable,
Espace le bascule, désactivable, sa glissière animée (immobile sous « réduire les animations »). La page `?kit` MUST
montrer ses deux états.

#### Scenario: Basculer au clavier
- **WHEN** le focus est sur un `Switch` éteint et Espace est pressée
- **THEN** il est allumé et porte `aria-checked="true"`

### Requirement: Indicateur qui glisse
La bibliothèque SHALL montrer le choix de `Toolbar` avec `glide` (ses boutons sont un seul choix : le bouton
enfoncé, `pressed`, est le choix ; sans `glide`, plusieurs bascules peuvent être enfoncées, comme dans la barre du
Texte riche) et de `Segmented` en ton `glass` par un **rond d'accent** qui **glisse** de l'ancien choix au nouveau (son bord avant d'abord,
l'arrière suit avec un léger rebond), l'icône du choix en `--accent-text` ; seuls `transform` et `opacity` bougent.
Sous « réduire les animations », il MUST sauter. Les deux pièces MUST partager la même mécanique. La page `?kit` MUST
les montrer, en colonne et en rangée.

#### Scenario: Sous « réduire les animations »
- **WHEN** l'outil actif passe de Sélection à Pinceau avec `prefers-reduced-motion`
- **THEN** le rond est aussitôt sur Pinceau, sans glisser

### Requirement: Hauteur de contrôle d'un habillage
Une interface posée sur une image (un habillage : l'éditeur du Dessin) SHALL avoir **une seule hauteur de contrôle**,
36 px (le jeton `--control-overlay`) : `IconButton` en taille `lg` (rond ou carré, l'icône centrée au pixel), `Toolbar`
en taille `lg` (une pilule : en rangée, la barre fait 36 px de haut, ses boutons ronds dedans ; en colonne, chaque
bouton fait 36 px), et `Button` sur le verre (`tone="glass"`) à la même hauteur et en pilule (`ghost` : sur la surface
de verre ; `primary` : à l'accent, comme Enregistrer). `Segmented` en ton `glass` se pose dans une barre de verre de
cette hauteur. Hors d'un habillage (les fenêtres), les tailles de la bibliothèque restent. La page `?kit` MUST les
montrer côte à côte.

#### Scenario: Une rangée alignée
- **WHEN** une rangée porte un `Button tone="glass"`, deux `IconButton size="lg"` et une `Toolbar size="lg"`
- **THEN** ils ont tous 36 px de haut, leurs icônes centrées
