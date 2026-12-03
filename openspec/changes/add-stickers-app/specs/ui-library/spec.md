## ADDED Requirements

### Requirement: Boutons d'une fenêtre empilés à l'étroit
Les boutons d'une fenêtre MUST passer l'un sous l'autre quand ils ne tiennent pas sur une ligne : dans toute fenêtre
de la bibliothèque (`Modal`, `ConfirmDialog`), quand ses boutons ne tiennent pas à leur largeur naturelle, ils passent **l'un sous l'autre**, chacun sur toute la largeur de la fenêtre, l'action en haut et
« Annuler » dessous ; aucun ne sort de l'écran à 360 px. Cela MUST se faire de soi-même (la largeur mesurée), sans
réglage par fenêtre, et l'ordre du clavier reste celui du code (« Annuler » d'abord). La page `?kit` MUST le montrer.

#### Scenario: Un long bouton à 360 px
- **WHEN** une confirmation « Supprimer pour tout le salon » s'ouvre dans un panneau de 360 px
- **THEN** « Supprimer pour tout le salon » et « Annuler » sont l'un sous l'autre, chacun sur toute la largeur, et
  aucun ne dépasse de la fenêtre

#### Scenario: Assez de place
- **WHEN** la même fenêtre s'ouvre dans un panneau de 780 px
- **THEN** les deux boutons sont sur une ligne, en bas à droite, à leur largeur naturelle
