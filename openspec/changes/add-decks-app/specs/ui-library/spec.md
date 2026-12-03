## ADDED Requirements

### Requirement: Le tapis des cartes
La bibliothèque MUST offrir `Felt`, le tapis vert des jeux de cartes (son dégradé, son rebord), dont les couleurs sont
des jetons partagés par la table de cartes et les applications. La page `?kit` MUST le montrer, en grand et en petit.

#### Scenario: Le même tapis
- **WHEN** on compare la table d'un Tarot et l'application Paquets de cartes
- **THEN** leurs tapis ont le même vert, le même dégradé et le même rebord

### Requirement: Une carte qui penche
La bibliothèque MUST offrir `Tilt` (et son crochet `useTilt`) : une boîte qui **penche vers le pointeur** (un angle
maximal donné, une perspective), une lumière douce et une bande de reflet qui suivent le pointeur, l'ombre qui s'en
écarte, et revient à plat quand il part. Seuls `transform` et `opacity` MUST bouger ; elle ne MUST pencher qu'avec un
vrai pointeur (`hover: hover` et `pointer: fine`), et sous « réduire les animations » la lumière seule bouge. Elle MUST
pouvoir être un bouton (rôle, nom accessible, clavier). La page `?kit` MUST la montrer.

#### Scenario: Le pointeur en haut à droite
- **WHEN** le pointeur passe dans le coin haut-droit d'une carte `Tilt`
- **THEN** le coin haut-droit recule, la lumière est dans ce coin, et la carte revient à plat quand il sort

### Requirement: Liste déroulante riche
La bibliothèque MUST offrir `RichSelect` : un bouton qui montre le choix (un contenu libre), et sous lui une fenêtre
(`Floating`) avec une liste d'**options libres** (rôle `listbox`, options `option` avec leur nom accessible, la choisie
marquée `aria-selected`) ; les flèches, Début et Fin déplacent l'option active, Entrée ou Espace choisit, Échap et un
clic dehors ferment ; la fenêtre tient dans la place sous le bouton. Désactivé, le bouton montre le choix sans s'ouvrir.
La page `?kit` MUST la montrer, fermée et ouverte.

#### Scenario: Choisir au clavier
- **WHEN** la liste est ouverte sur « Classique » et l'on presse ↓ puis Entrée
- **THEN** la deuxième option est choisie et la fenêtre se ferme

### Requirement: Rangée qui défile sans fin
La bibliothèque MUST offrir `Marquee` : une rangée doublée (la copie cachée aux lecteurs d'écran) qui défile **sans
fin**, sans saut à la boucle, **seulement** quand le pointeur est sur elle ou sur son parent, et s'arrête là où elle
est ; ses bords sont fondus ; seul `transform` bouge. Sous « réduire les animations », elle MUST être une rangée qu'on
fait défiler soi-même, sans copie. La page `?kit` MUST la montrer.

#### Scenario: Survolée puis quittée
- **WHEN** le pointeur entre sur une rangée de 22 cartes puis en sort au bout de 3 s
- **THEN** la rangée a glissé d'environ 115 px et reste à cette place
