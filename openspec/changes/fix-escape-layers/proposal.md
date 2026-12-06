## Why

Dans le Dessin, Échap avec le menu « ⋯ » d'un calque ouvert fermait **tout le panneau** au lieu du seul menu. Cause :
le crochet `useDismiss` (donc `useEscape`) de la bibliothèque écoutait Échap sur `window`, après l'écouteur du
panneau (`useShellEscape`, `app/hooks.ts`), ajouté plus tôt : le panneau voyait la touche avant le menu. `Floating`,
`Lightbox` et d'autres écoutaient déjà sur le document, chacun à sa façon (et leur ordre entre eux n'était pas réglé).

## What Changes

- **Une seule règle** : toute pièce de `design/` qui se ferme sur Échap (`Modal`, `Popover` et son `Menu`, `Floating`,
  `Lightbox`, `useDismiss`) passe par `useEscape` : un seul écouteur sur le **document**, avant celui du panneau sur
  `window`, qui donne la touche à la pièce **ouverte en dernier** et à elle seule, puis la marque traitée
  (`preventDefault`) ; le panneau et les écouteurs plus loin ne la voient plus.
- Le panneau ne se ferme sur Échap que si rien n'a traité la touche (inchangé). Quitter un niveau de composition, la
  visionneuse, les fenêtres : inchangés.
- `Launcher` (le sélecteur d'apps) prend la même règle au lieu de son écouteur à part.

## Impact

- Spec : `ui-library` (une exigence ajoutée). Aucune règle de jeu, aucun changement de protocole.
