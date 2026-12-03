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

### Requirement: Champ de texte à images
La bibliothèque MUST offrir un champ de texte d'une ligne, `RichInput`, qui montre certains morceaux de son texte comme
des **images** — ceux que lui désigne son utilisateur (le chat : les `:nom:` des emoji du salon) — sans changer sa
valeur : sa valeur MUST rester un texte, chaque image valant le texte qu'elle remplace (dans la valeur, la position du
curseur, la copie). Chaque image MUST être **atomique** : effacée, sautée et sélectionnée d'un bloc. Le champ MUST avoir
l'apparence d'un `TextInput` (bord, anneau de focus, texte indicatif, désactivé), le rôle `textbox` et un nom
accessible, et n'accepter que du **texte brut** (collage, dépôt) ; ses images MUST être construites comme des éléments
(l'adresse posée en propriété), jamais par du HTML texte. La page `?kit` MUST le montrer : vide avec son texte
indicatif, avec des images, désactivé.

#### Scenario: Une image du champ
- **WHEN** le champ vaut « salut :ouf: » et désigne `:ouf:` comme image
- **THEN** il montre « salut » et l'image, sa valeur reste « salut :ouf: », et un Retour arrière en fin de champ efface
  l'image entière

#### Scenario: Un collage mis en forme
- **WHEN** on colle dans le champ un texte copié d'une page, avec du gras et un lien
- **THEN** seul le texte s'écrit, sans gras ni lien
