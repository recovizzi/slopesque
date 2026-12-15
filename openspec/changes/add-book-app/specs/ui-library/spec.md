## ADDED Requirements

### Requirement: Pièces construites par Ma Petite Histoire
Les pièces qui manquent à la bibliothèque et que Ma Petite Histoire demande SHALL être construites **dans
`apps/web/src/design/`**, au premier jalon de l'application, avec les règles de la bibliothèque : la bonne couche, une
section de `?kit` en clair et en sombre, un test, l'export par le baril `design/index.ts`, au moins un usage, et les
contrôles de `scripts/library-check.mjs`. Une pièce de la bibliothèque MUST NOT vivre dans `features/book/`. La passe sur les pièces communes
(ARCH-005) vient après Ma Petite Histoire et les reprend.
Spec : F-009b, F-018.

#### Scenario: Une pièce oubliée du kit
- **WHEN** une pièce nouvelle est exportée par `design/index.ts` sans section dans `?kit`
- **THEN** le `lint` du web échoue et la nomme

### Requirement: Sélecteur de nombre
La bibliothèque SHALL avoir un **sélecteur de nombre** : un champ numérique avec « − » et « + », un minimum, un maximum
facultatif, un pas (2 pour un nombre pair), le texte tapé gardé tel quel puis la valeur ramenée dans les bornes et au
pas quand le champ perd le focus ou sur Entrée, avec une phrase qui le dit ; flèches haut et bas, Page haut et bas ;
`role="spinbutton"` et ses valeurs lues par un lecteur d'écran.
Spec : F-009b, F-042.

#### Scenario: Un nombre impair
- **WHEN** le pas est 2, le minimum 4, et Léa tape 13 puis quitte le champ
- **THEN** la valeur devient 14 et une phrase dit qu'elle a été arrondie au nombre pair

### Requirement: Menu contextuel
La bibliothèque SHALL avoir un **menu contextuel** : ouvert par un clic droit, un appui long (toucher) ou `Maj+F10` /
la touche Menu sur l'élément qui a le focus, à l'endroit du pointeur ou sous l'élément, gardé dans le panneau ; il
reprend les entrées, sections et raccourcis du menu de la bibliothèque, se parcourt aux flèches, se ferme par Échap
(selon la règle des pièces superposées) et rend le focus à l'élément.
Spec : F-009b, F-017, F-052.

#### Scenario: Au bord du panneau
- **WHEN** Léa fait un clic droit sur la dernière page de la bande, au bord droit d'un panneau de 360 px
- **THEN** le menu s'ouvre entièrement dans le panneau

#### Scenario: Au clavier
- **WHEN** le focus est sur une carte et Léa tape `Maj+F10` puis Échap
- **THEN** le menu s'ouvre puis se ferme, et le focus revient à la carte

### Requirement: Cadre plein panneau
La bibliothèque SHALL avoir un **cadre d'application plein panneau** : une barre en haut (retour, titre tronqué, actions
qui passent dans « ⋯ » quand la place manque — chaque action dit à partir de quelle largeur son libellé s'écrit et
jusqu'à quel gabarit, étroit ou normal, elle passe dans « ⋯ »), un corps qui prend toute la place restante et défile de
lui-même (sauf quand l'application pose ses propres volets), et des gabarits lus sur la place réelle (large, normal,
étroit, bas) donnés à son contenu. Il MUST tenir à 360 × 420 px sans débordement horizontal.
Spec : F-009b, F-059b, F-059h.

#### Scenario: Les actions replient
- **WHEN** le cadre est large de 360 px et sa barre a six actions
- **THEN** les actions rares passent dans « ⋯ » et rien ne déborde

### Requirement: Champ de recherche
La bibliothèque SHALL avoir un **champ de recherche** commun : l'icône loupe, le bouton « Effacer » quand il a du texte,
Échap qui l'efface (le premier Échap est consommé : la fenêtre dessous reste ouverte) puis, le champ vide, rend le focus
à ce qui l'avait avant le raccourci et passe à la pièce dessous, un raccourci donné par l'hôte (`/` ou `Ctrl+F`) pour y
entrer, et une recherche sans casse ni accents offerte par une fonction de `lib/`.
Spec : F-009b, F-012, F-014.

#### Scenario: Effacer
- **WHEN** le champ contient « nuage » et Léa tape Échap
- **THEN** le champ se vide ; un second Échap passe à la pièce suivante

### Requirement: Code QR
La bibliothèque SHALL avoir une primitive **`QrCode`** qui dessine en SVG, par React, le code QR d'une adresse (calcul
par une fonction pure de `lib/` ou une petite bibliothèque MIT), aux couleurs du thème avec un contraste suffisant pour
être lu, une marge blanche, et un libellé pour les lecteurs d'écran.
Spec : F-145i.

#### Scenario: Lisible en sombre
- **WHEN** le thème est sombre
- **THEN** le code reste noir sur blanc dans sa marge, et un téléphone le lit

### Requirement: Icônes du livre
La bibliothèque SHALL avoir les icônes que Ma Petite Histoire demande (livre ouvert, couverture, tranche, page texte,
ambiance, bruitage, silence, versions, plein écran…), dessinées comme les autres, montrées dans `?kit`.
Spec : F-059, F-005.

#### Scenario: Dans le kit
- **WHEN** on ouvre `?kit` en sombre
- **THEN** les icônes du livre y sont, à la taille et à l'épaisseur des autres
