## Why

La barre fine et discrète (`ScrollArea`, `add-poll-app`, « Défilement discret du compositeur ») ne sert qu'à la page
du Sondage et au rail des applications : partout ailleurs, chaque zone qui défile montre la barre du navigateur
(épaisse, différente d'un système à l'autre, qui prend de la place). Et la barre fine ne fait que montrer la
position : on ne peut ni la saisir ni la viser. Demande de l'utilisateur (2026-12-02) : qu'elle devienne **LA** barre
de défilement de toute l'application, qu'on puisse **la saisir** à la souris, et qu'elle **grossisse au survol** sans
rien déplacer.

## What Changes

- **Saisissable** : à la souris, le pouce se saisit et se glisse ; le défilement suit tant que le bouton est tenu,
  même hors de la zone. Un appui sur la piste, hors du pouce, fait défiler d'une page vers lui. La molette au-dessus
  de la piste fait défiler la zone. Clavier, molette, pavé tactile, doigt, `scrollIntoView` restent ceux du
  navigateur ; la barre reste cachée aux lecteurs d'écran (la zone qui défile est l'élément accessible).
- **Grossit au survol** : une bande le long du bord (un peu plus large que le pouce) fait grossir le pouce (de 3 à
  8 px, en douceur ; sans transition sous `prefers-reduced-motion`) quand la souris s'en approche ; il reste gros
  pendant qu'on le glisse. La barre est dessinée **par-dessus** le contenu : elle ne prend aucune place, rien ne bouge.
  Au doigt, ni bande ni survol : le doigt fait défiler la zone.
- **Partout** : toute zone qui défile de l'interface est une `ScrollArea` (chat, panneaux du chat, fenêtre des GIF,
  volets, fenêtres, scène, lanceur, palmarès, crédit social, résultats d'une table de cartes, Demi-disque, Roulette,
  intégration web, visionneuse, page `?kit`…). Exceptions nommées : le document d'une page dans son propre onglet
  (page `?kit`, page d'installation) ; l'activité Sondage, retirée par un changement à part.
- **Garde-fou** : `pnpm --filter @slopesque/web lint` refuse un `overflow: auto | scroll` hors de la `ScrollArea`
  (liste `RAW_SCROLL`, exceptions nommées avec leur raison dans `scripts/source-allowlist.mjs`).

## Impact

- Spec : `ui-library` (une exigence ajoutée). L'exigence « Défilement discret du compositeur » (`add-poll-app`) reste
  vraie : la page du Sondage utilise la même barre.
- Code : `apps/web` seulement (`design/composites/ScrollArea.tsx`, chaque zone qui défile, `scripts/`) ; ni le serveur,
  ni le protocole.

## Questions ouvertes

- Un appui sur la piste fait défiler d'une page (90 % de la zone) vers le pouce, sans répétition si l'on garde le
  bouton enfoncé : à confirmer (autre choix : sauter directement à l'endroit visé).
- La bande du bord (10 px) est posée sur le contenu quand la zone déborde : un clic sur les 10 derniers pixels d'une
  ligne vise la barre, plus la ligne. Les zones ont presque toutes une marge intérieure plus large ; à confirmer.
