Chaque jalon se termine vert (`pnpm check` sur ses paquets, `openspec validate --strict`) et commité. Ordre :
M8 → (M8b ∥ M9a ∥ M11) → (M9b ∥ M9c ∥ M10) → (M12 ∥ M13) → M14. Les tests serveur et l'e2e passent par le harnais
d'isolation (une base, des seaux, un Redis et un décalage par agent).

## 0. M8 — Spécification

- [x] 0.1 [docs] `add-draw-motion` : proposal (décisions 1 à 14 du 2026-12-05, choix par défaut 1 à 22), design (modèle
      v2, migration, lentille de niveau, recette, interpolation, sens de rotation, opérations, mixage cuit, limites,
      histoire par niveau, éditeur, frise, caches et banc, ton du verre, profil), specs `draw-app` et `ui-library` ;
      `openspec validate add-draw-motion --strict` et `openspec validate --all --strict`

## 1. M8b — Verre sombre durci, barres d'options à 360 px

- [x] 1.1 [web] `design/` : verre sombre à 82 %, `--muted` du verre à 90 % ; `.btn.xs[aria-pressed='true']` et le
      bouton principal sur le verre lisent `--accent-text` ; `prefers-reduced-transparency` et `prefers-contrast: more` :
      verre opaque, sans flou ; tests ; `?kit` (captures avant / après sur un dessin blanc)
- [x] 1.2 [web] `Slider` : la valeur réserve la largeur de sa plus longue valeur ; dans une barre d'options, les
      curseurs rétrécissent, puis le « ⋯ » de la barre ; chaque outil vérifié à 360 px et dans un panneau bas (le
      lissage « 60 » et « 100 » du pinceau) ; tests
- [x] 1.3 [e2e] Étape `draw/` : à 360 px et dans un panneau bas, pour chaque outil, aucun élément ne sort de sa barre
      d'options ; contraste mesuré du titre et des libellés sur une planche blanche (≥ 4,5:1)

## 2. M9a — Modèle v2 : schéma, migration, lentille, recette, limites

- [x] 2.1 [draw] Schéma v2 : `EASES`, `SPINS`, `TEXT_MODES`, `PoseSchema` (par genre), `KeySchema`, `MotionSchema`,
      `motion` sur chaque calque, le genre `comp` (récursif), `v: 2` ; types ; `makeX` et `emptyDocument` écrivent
      `motion: null` ; tests (refus, champs requis)
- [x] 2.2 [draw] `upgradeDocument` (idempotente, à partage de structure) ; `parseDocument` migre puis valide ; les
      renvois sur l'arbre (`id` d'image uniques dans le document, `id` de calque dans l'arbre, plages, étapes et
      cellules sur la frise de leur niveau, étapes distinctes et rangées, `pose.kind`, le reflet du Début, tampons sans
      composition ni mouvement, pas de mouvement dans un niveau fixe) ; tests
- [x] 2.3 [draw] Historique gardé : `KeptStep` v2 (`level`), un pas v1 lu au niveau du projet, `restoreHistory` migre
      chaque document rendu ; `delta.ts` sur les listes imbriquées (`comp.layers`, `comp.timeline.frames`) ; tests sur
      des fixtures v1 (documents et pas gardés des projets de l'e2e) : ouverts, joués à l'identique, annulés
- [x] 2.4 [draw] Lentille : `levelView` (mémoïsée), `writeLevel` (partage de structure, tampons et blobs du document,
      frise d'une composition jamais `null`), `withinLevel`, `deepestLevel`, `levelOfLayer` ; tests (une opération
      existante de chaque famille appliquée dans une composition à la profondeur 3)
- [x] 2.5 [draw] Ce qui parcourt l'arbre : `pruneStamps`, `projectBytes`, les blobs d'un document, `growCanvas`,
      `svgBlockers` (« Une composition ne passe pas en SVG »), `countLayers` ; tests
- [x] 2.6 [draw] Recette : `RecipeStep` (`reveal`, l'étape `comp`), `levelRecipe`, `frameRecipe`, `stillRecipe` ;
      `layerAt` (squelette : sans mouvement, le calque lui-même ; mémoïsé) ; `compFrameAt` (boucle, une fois, niveau
      fixe), `compCoverage` (tours, fin, coupée, images sautées) ; tests
- [x] 2.7 [draw] Profil : `limits.allLayers` (40), `animation.evolution`, `comp: { depth }` ; `Refusal` gagne
      `allLayers`, `depth`, `steps`, `between`, `comp` ; `withinLevel` refuse au-delà de 40 ; tests
- [x] 2.8 [draw] Historique par niveau : `Snapshot { doc, level }`, `push(…, level)`, `undo` / `redo` rendent le niveau
      du pas ; tests

## 3. M9b — Le mouvement dans le modèle

- [x] 3.1 [draw] `anim/ease.ts` : les six amortis (courbes de Bézier comme en CSS, palier) ; tests aux bornes et aux
      points connus
- [x] 3.2 [draw] `colour-mix.ts` : OKLab, alpha à part, prémultiplié, « Aucune » ↔ couleur, contours ; bornes ; tests
      (rouge → vert sans gris, apparition en fondu, états exacts aux étapes)
- [x] 3.3 [draw] `anim/motion.ts` : `layerAt` complet — progression au temps, position, échelle en logarithme,
      retournement, opacité, champs de chaque genre, bascules, Rebond borné ; mémoïsé (le même objet sur les images
      tenues) ; tests par genre
- [x] 3.4 [draw] Rotation : `travel` (sens, tours), `angleAt` ; tests des cas limites (0 → ± 180, 350 → 10 et
      10 → 350 dans les deux sens, 0 / 360, plusieurs tours, `a ≡ b` sans tour)
- [x] 3.5 [draw] `anim/match.ts` : appariement des chemins et sous-chemins, sens, nœuds ajoutés sans changer la
      courbe, point de départ, fondu ouvert ↔ fermé ; forme → autre sorte de forme ; cache ; tests sur les formes de
      base
- [x] 3.6 [draw] `anim/text-motion.ts` : Automatique, Compteur (décimales, séparateur, ancrage), Machine à écrire (par
      graphème, `reveal`), Fondu (deux étapes), Brouillage (déterministe) ; tests
- [x] 3.7 [draw] `ops/motion.ts` : `startMotion` (et un projet fixe animé sans calque animé), `addMotionFrames`,
      `setPassage`, `moveStep`, `stopMotion`, `withMotion` (le reflet du Début) ; tests
- [x] 3.8 [draw] `frameView` et `settleFrameEdit` : étape, portée Toutes, mouvement entier (position, échelle,
      retournement, rotation par l'angle cumulé), refus `between`, champs non évolutifs à toute image, changement de
      genre sur toutes les étapes, `motion` changé pris tel quel ; un geste de rotation sur une étape (trajets, sens et
      tours relus, 20 tours au plus) ; tests par genre et par cas, aucune image qui saute
- [x] 3.9 [draw] `reshape` et la frise : étapes qui glissent vers l'intérieur, évolution arrêtée à une étape, Inverser
      (sens retourné, amorti en miroir), Aller-retour (étapes du retour, refus au-delà de 8), Dupliquer et insertions
      interpolées ; `toStill` (l'état de l'image restante) ; tests

## 4. M9c — La composition dans le modèle

- [x] 4.1 [draw] `ops/comp.ts` : `compose` (un calque, plusieurs à même plage ; neutre, rien ne bouge ; frise copiée de
      la plage avec de nouveaux `id`, calques recalés, étapes hors plage remplacées ; niveau fixe : une image ;
      refus : verrou, plages, profondeur, 40 calques, côté, profil) ; tests
- [x] 4.2 [draw] `rekeyLevel` (Dupliquer une composition), `setPlayback`, suppression d'un sous-arbre ;
      `fitParentTimeline` (un parent fixe ou d'une image prend les durées) ; tests
- [x] 4.3 [draw] `mix/bake.ts` : `planMix` → `bake` pour ce qui varie dans le temps ; `planBake` (boîte sur toutes les
      images, groupes d'images identiques, plage couvrante), `applyBake` ; tests (rien ne bouge, compte qui baisse,
      cellules partagées)
- [x] 4.4 [draw] `planFreeze` / `applyFreeze` (`shiftOrigin` : transformation, masque et étapes recalés ; cellules par
      les images du parent ; niveau fixe : une image) ; « Mixer dans l'animation » d'un calque qui évolue (tampons par
      état) et d'une composition (cellules à aplatir) ; tests
- [x] 4.5 [draw] Poids : l'estimation d'un mixage cuit et le refus de 40 Mo ; tests

## 5. M10 — La frise simplifiée

- [x] 5.1 [web] Magasin : `scope` (Sélection à l'ouverture, par niveau), `scopeFrames` ; toutes les actions de la frise,
      le pinceau, la gomme, « Mixer dans l'animation », Durée… sur la portée ; tests
- [x] 5.2 [web] Le `Segmented` de la portée dans la frise ; à 360 px et replié, en tête du « ⋯ » et le badge ; « Tout »
      retiré ; tests de composant
- [x] 5.3 [web] « ⋯ » raccourci : le groupe titré « Ordre » dans le même menu, « Garder seulement… », libellés à la
      portée ; tests
- [x] 5.4 [draw] [web] « Aussi sur » : `reapply` (tampon, durée), la pastille, un pas par bouton, les images cerclées et
      leur nombre ; tests
- [x] 5.5 [web] Plage : « Visible : sur la sélection | sur toutes » dans le menu d'un calque ; poignées (glisser,
      clavier) vérifiées ; tests

## 6. M11 — Interface givrée, bouton de thème, préférence, kit

- [x] 6.1 [web] Jetons du ton (`--glass-ink`, `--glass-muted`, opacités, flou, bordure, survol) et
      `[data-glass='frost']` (`DESIGN.md` § 5.2) ; `glass.css` et `button.css` lisent les jetons sans les reposer ;
      tests
- [x] 6.2 [web] Audit de `--on-color` sous le verre → `--glass-ink` (`design/`, `strip.css`, `layers.css`,
      `editor.css`, `draw-home.css`) ; la frise à `--glass-opacity-strong`
- [x] 6.3 [web] Contexte `GlassTone` dans `design/` ; `Floating`, `Menu` et `Modal` en ton verre posent `data-glass` ;
      `?kit` (section « Verre : sombre et givré » : fonds clair, sombre, photo) ; tests ; `LIBRARY_CLASSES` si besoin
- [x] 6.4 [web] Éditeur : props `glass`, `onGlassChange` ; le bouton de thème à gauche d'Aide (icône `glassTone`,
      infobulle, absent sans rappel) ; le moteur relit ses couleurs ; tests de composant
- [x] 6.5 [web] `Device.glass` (`lib/device.ts`, défaut et valeur inconnue) ; l'hôte Dessin la lit et l'enregistre
      (`setDevice`) ; tests
- [x] 6.6 [web] `Breadcrumb` dans `design/composites/` (normal, compact avec points de niveau, action à sa suite) ;
      `?kit` ; tests

## 7. M12 — L'Évolution dans l'éditeur

- [x] 7.1 [web] Magasin : `useFrameDoc`, `useDoc` et `useRootDoc` ; toutes les lectures de `history.present` passées
      par eux ; `apply` passe par `settleFrameEdit` et `withinLevel` ; `lastEase` ; tests
- [x] 7.2 [web] Le moteur montre la vue de l'image (les calques à leur état, un changement de genre reconstruit
      l'objet) ; `turned` (angle cumulé d'un geste de rotation) dans `transformed` ; tests
- [x] 7.3 [web] « Faire évoluer » (menu du calque, barre d'options de Sélection ; un calque à la fois) ; la fenêtre
      « Ajouter des images » ; un projet fixe animé ; tests
- [x] 7.4 [web] Le bandeau (`editor/motion/Banner.tsx`) : étapes, options du passage (amorti et `EaseCurve`, Sens,
      Tours, Texte), ✕ ; 360 px et panneau bas ; tests de composant
- [x] 7.5 [web] Sur une étape : liseré, fantôme, trajectoire, arc de rotation (`Preview.motion`, couleurs des jetons) ;
      la pastille « Image intermédiaire — modifiez le Début ou la Fin » et ses deux boutons ; tests
- [x] 7.6 [web] Les ◆ sur la barre de plage (aller, options, glisser) ; miniatures des images calculées ; tests
- [x] 7.7 [web] Rendu : `reveal` (styles par caractère), le fondu en deux objets, la palette du GIF au milieu des
      évolutions ; « Mixer dans l'animation » d'un calque qui évolue ; tests
- [x] 7.8 [web] Aide : section « Évolution » (exemples dessinés : trajectoire et amortis, sens de rotation), la portée et
      « Aussi sur » ; tests

## 8. M13 — La Composition dans l'éditeur

- [x] 8.1 [web] Magasin : `level`, `levels` (mémoire par niveau), entrer, sortir (`fitParentTimeline`), Annuler et
      Rétablir qui changent de niveau ; Échap ; tests
- [x] 8.2 [web] Rendu récursif (`DrawRenderer` sur l'étape `comp`, échelle finale, image intermédiaire si masque, effet
      ou opacité) ; `CompCache` (LRU en pixels, partagé, fermé avec l'éditeur) ; bandes statiques à la lecture ; tests
- [x] 8.3 [web] Le moteur : une composition comme objet image du niveau ; le reste estompé à 30 % ou caché
      (`engine.rest`), liseré ; « Voir le reste » ; tests
- [x] 8.4 [web] `LevelBar` : le fil d'Ariane et « ✓ Appliquer » (infobulle au nom du parent), compact à 360 px, l'état
      urgent de l'hôte gardé ; tests de composant
- [x] 8.5 [web] La ligne d'une composition (icône, détail, badge ↻ / 1×, crans, fin hachurée, « coupée », images
      sautées) ; son menu ; « Animer ce calque » / « Animer ensemble » (grisé avec sa raison) ; double-clic ; tests
- [x] 8.6 [web] Mixer cuit et Figer en images : la confirmation (images, poids estimé), le rendu des groupes, le poids
      revérifié, un pas ; « Mixer dans l'animation » d'une composition ; tests
- [x] 8.7 [web] Les limites : le message « 40 calques au plus dans le projet (40/40) » et « Mixer… », la profondeur ;
      tests
- [x] 8.8 [e2e] Banc `tests/e2e/bench/motion.mjs` (800 px, 150 images, trois évolutions, une composition à trois
      niveaux) : temps de rendu par image (médiane, p95), export WebP, mémoire du cache ; chiffres au journal ; le
      budget du cache ajusté
- [x] 8.9 [web] Aide : section « Composition » (le fil d'Ariane dessiné ; mixer des compositions : ne se rouvre plus) ;
      raccourcis (Échap remonte, double-clic) ; tests

## 9. M14 — Vérification

- [x] 9.1 [e2e] Étapes `draw/` : faire évoluer une forme (déplacer, agrandir, recolorer), un texte Compteur et Machine à
      écrire, un vecteur (un point tiré) ; amorti ; sens et tours (un geste vers la gauche, plus d'un tour) ; modifier
      entre deux étapes (mouvement entier, pastille) ; portée Toutes ; Aller-retour
- [x] 9.2 [e2e] Étapes `draw/` : animer un calque, entrer, « ✓ Appliquer », Échap, imbriquer trois niveaux (le quatrième
      grisé), En boucle / Une fois, Annuler qui change de niveau, Dupliquer, mixer deux compositions (ne se rouvre
      plus), figer et peindre, 40 calques ; un projet fixe qui devient animé en remontant
- [x] 9.3 [e2e] Étapes `draw/` : la portée, « Aussi sur », le « ⋯ » à 360 px, « Visible », les poignées de plage ; le
      bouton de thème (givré gardé après réouverture, menus et fenêtres givrés) ; un projet v1 (fixture) ouvert, joué et
      annulé ; l'export WebP animé d'une évolution et d'une composition (images décodées)
- [x] 9.4 [docs] `CLAUDE.md` (le dossier de `packages/draw` et de l'éditeur s'il a changé), `apps/web/ARCHITECTURE.md`
      (niveaux, matérialisation, ton du verre) ; captures du kit (`kit.mjs`) des pièces nouvelles et des deux tons
- [x] 9.5 [check] `openspec validate --all --strict`, `pnpm check`, `pnpm build`, e2e `draw`, `run`, `polls`, `cards`,
      `decks` ; tâches cochées

## 10. M15 — Retours du 2026-12-06

Décisions 15 à 21 et choix par défaut 23 à 29 de la proposal (revue UX du tour 3).

- [x] 10.1 [docs] Proposal (décisions 15 à 21, choix 23 à 29), specs `draw-app` (portée dans le « ⋯ », présence d'un
      nouveau calque, « Visible sur … », replier les calques, copier et coller, frise au clavier, Enchaîner, plus de
      badge de composition) ; `openspec validate --all --strict`
- [x] 10.2 [web] Replier le panneau des calques : le bouton, l'état gardé par l'hôte (`Device`), déplié le temps de
      renommer ou d'un menu ; tests
- [x] 10.3 [web] La portée en tête du « ⋯ » de la frise (badge et infobulle hors de « Sélection ») ; la présence d'un
      nouveau calque par la portée (l'entonnoir) ; « Visible sur … » ; le pinceau jamais dans une encre invisible ;
      tests
- [x] 10.4 [draw] [web] Copier, coller : `layerCopy`, `pasteLayers` (niveaux, rang des images, niveau fixe, limites) ;
      la marque du presse-papiers ; menu et raccourcis ; aide ; tests
- [x] 10.5 [web] La frise au clavier (←, →, Début, Fin, Maj + flèches, anneau de focus) ; tests
- [x] 10.6 [draw] [web] « Enchaîner » : `chainMotion` (images suivantes, images ajoutées, plage étendue, 8 étapes) ; la
      fenêtre ; tests
- [x] 10.7 [web] Composition : plus de badge, « En boucle » / « Une fois » dans le menu seulement ; aide ; tests
- [x] 10.8 [e2e] Étapes `draw/` : replier (gardé après réouverture), la portée dans le « ⋯ » et un calque nouveau sur
      la sélection, copier et coller (et une image collée ensuite), la frise au clavier, Enchaîner ; les étapes
      changées
- [x] 10.9 [check] `openspec validate --all --strict`, `pnpm check`, `pnpm build`, e2e `draw` et `run`

## 11. M16 — Retours du 2026-12-06 (2)

Décisions 22 à 26 et choix par défaut 30 à 34 de la proposal (tests pratiques du tour 4) ; les choix 1 à 29 validés.

- [x] 11.1 [docs] Proposal (décisions 22 à 26, choix validés, choix 30 à 34), specs `draw-app` (portée en sélecteur
      segmenté, menu d'un calque en sections, le calque choisi garde la prise, longueur en secondes ou en images, largeur
      du bandeau) et `ui-library` (sections et choix dans un menu, `UnitInput`, `Floating` ajusté à son contenu) ;
      `openspec validate --all --strict`
- [x] 11.2 [web] `design/` : `MenuSection`, `Segmented` en menu (`menuitemradio`, ↑ ↓ du menu, ← → du choix, le rond
      qui glisse) ; `Floating` `fit` à la largeur de son contenu ; `?kit`, tests ; les menus titrés du Dessin (« ⋯ » de
      la frise, « Amorti », « Rotation », « Texte ») et la portée passent dessus
- [x] 11.3 [web] Le menu d'un calque en sections (Édition, Animation, Lecture, Calque), « Lecture » en un seul choix ;
      chaque genre de calque et plusieurs calques ; tests
- [x] 11.4 [web] Le calque choisi garde la prise : la recherche de cible de Fabric (`editor/fabric/`), l'outil Points ;
      tests
- [x] 11.5 [draw] [web] `UnitInput` (`design/`, `?kit`, test) ; la longueur en secondes ou en images dans « Ajouter des
      images » et « Enchaîner » (conversion, taux rappelé) ; tests
- [x] 11.6 [web] Le bandeau à la largeur de son contenu, en haut, dans le panneau à 360 px ; tests
- [x] 11.7 [e2e] Étapes `draw/` : la portée segmentée (lue et changée), la prise du calque choisi (et hors de lui, dans
      une composition), l'unité basculée et convertie, le bandeau sans retour à la ligne (plus large que la place libre,
      dans le panneau à 360 px) ; captures du kit
- [x] 11.8 [fix] Échap : un menu ouvert sur le bandeau (« Amorti ») se ferme seul, sans désélectionner ni fermer le
      panneau ; Échap qui désélectionne prend la touche (le panneau reste) ; le menu d'un `Popover` reste près de son
      bouton quand ce bouton est hors de la vue (les menus ouverts du `?kit` dans ses captures) ; le « ⋯ » d'un calque
      borné à la hauteur de l'éditeur, ses sections défilent
- [x] 11.9 [check] `openspec validate --all --strict`, `pnpm check`, `pnpm build`, e2e `draw` et `run`

## 12. M17 — Retour du 2026-12-06 (3)

- [x] 12.1 [docs] Proposal (décision 27), spec `draw-app` (« Faire évoluer » rend le calque visible du Début à la Fin,
      « Enchaîner » de même)
- [x] 12.2 [draw] Une aide commune `coverSpan` (`anim/timeline.ts`) : la plage d'un calque étendue à un intervalle
      d'images ; utilisée par `startMotion` et `chainMotion` ; tests
- [x] 12.3 [e2e] Étape `draw/` : un calque visible sur une seule image, « Faire évoluer » → visible sur toute
      l'évolution
- [x] 12.4 [check] `openspec validate --all --strict`, `pnpm check`, `pnpm build`, e2e `draw`
- [x] 12.5 [fix] Une image lâchée par un cache (les cellules composées d'un calque animé, les images des compositions)
      n'est plus vidée : l'objet du canvas pouvait encore la dessiner, et le canvas cassait (rendu en escalier, fond
      effacé) dès qu'un projet avait plus d'images dessinées que le cache n'en garde ; une image vide n'est jamais
      dessinée (`fabric/picture.ts`) ; étape e2e `draw/cells.mjs` (20 images dessinées)

## 13. Retour du 2026-12-10 (test manuel)

- [x] 13.1 [docs] Proposal (décisions 28 et 29), spec `draw-app` (« Faire évoluer » demande sa durée à chaque fois,
      depuis l'image courante, les images existantes réutilisées, celles qui manquent ajoutées à la fin ; un groupe ;
      scénarios « Plusieurs calques, une durée chacun », « Un groupe de calques »), design § 6.1, aide « L'évolution »
- [x] 13.2 [draw] `ops/evolve.ts` : `evolveStart`, `evolveRoom`, `evolveFor`, `startMotions`, `evolveBlock`,
      `appendFrames` (partagé avec `chainMotion`) ; `startMotion` sans le cas du projet fixe ; tests
- [x] 13.3 [web] La fenêtre qui demande la durée à chaque évolution (remplacée en 14.3) ; « Faire évoluer » sur
      plusieurs calques choisis (menu du calque, barre d'options de Sélection), grisé en nommant le calque qui bloque ;
      tests
- [x] 13.4 [e2e] Étapes `draw/evolution.mjs` : trois calques l'un après l'autre, la fenêtre à chaque fois, des durées
      différentes, la frise qui ne grandit que s'il le faut (`evolveEach`) ; un groupe de deux calques déplacé sur la
      Fin (`evolveGroup`)

## 14. Retour du 2026-12-10 : la fenêtre d'avant et son rythme

- [x] 14.1 [docs] Proposal (décisions 25, 28 et 33 : la fenêtre « Ajouter des images » d'avant, ses images par seconde),
      spec `draw-app` (l'exigence, le scénario « Plusieurs calques, une durée chacun »), design § 6.1, aide
      « L'évolution »
- [x] 14.2 [draw] `evolveRoom` et `evolveFor` au rythme choisi (`ms`) : images ajoutées de cette durée, images
      réutilisées gardant la leur, projet fixe animé à ce rythme ; tests
- [x] 14.3 [web] « Faire évoluer » ouvre `AddFramesWindow` (durée s / images, 10 / 15 / 25 images/s, « Garder ces
      images », dernier choix gardé) ; `evolvePlan` / `evolveWords` ; la fenêtre `EvolveWindow` et `lastLength`
      supprimés ; tests
- [x] 14.4 [e2e] `evolveEach` choisit 25 images/s une fois (nombre d'images, durée des images ajoutées) ; plusieurs
      calques choisis au Ctrl+clic ; les étapes qui ouvraient « Faire évoluer » ouvrent « Ajouter des images »

## 15. Retour du 2026-12-10 (2) : l'évolution au geste

- [x] 15.1 [docs] Proposal (décisions 30 à 35 ; décision 5 et choix 16 remplacés), spec `draw-app` (« Évolution :
      modifier entre deux étapes » réécrite, « Évolution : le menu du calque », le menu d'un calque, l'Aide) ; décisions
      35 (Ctrl+G annulé) à 38, exigences « Évolution : un amorti pour toute l'évolution », le bandeau (Précédent,
      Suivant, l'appui long), « Composition : mixer et figer », « Animation : plages et mixage dans les images »
- [x] 15.2 [draw] `settleFrameEdit` : un geste sur une image qui n'est pas une étape pose une étape (passage coupé :
      amorti, sens, tours partagés) ; avant le Début, après la Fin : nouvelle étape au bout, plage étendue ; 8 étapes
      au plus (refus `steps`) ; la portée « Toutes » et le mode « toute l'évolution » décalent tout le mouvement ; la
      refusal `between` retirée ; tests ; design § 5.2, § 6.2
- [x] 15.3 [web] Plusieurs calques choisis : un geste agit sur l'évolution de chacun (un pas) ; « Déplacer toute
      l'évolution » (menu du calque, un geste, la barre d'options « Toute l'évolution ✕ », Échap) ; la pastille
      « Image intermédiaire » retirée ; tests
- [x] 15.4 [draw] `removeStep` (le passage d'avant jusqu'à l'étape suivante ; le Début ou la Fin retirés : la voisine
      prend leur place ; 2 étapes au moins) ; tests
- [x] 15.5 [web] Menu du calque, section Animation : « Supprimer l'étape » (grisée avec sa raison ; aussi au menu du
      ◆), « Retirer l'évolution » (chaque calque choisi, l'état de l'image courante, un pas ; le ✕ du bandeau la même) ;
      tests
- [ ] 15.6 [docs] Aide « L'évolution » (une étape posée entre deux, les trois entrées du menu), « Les raccourcis »
      ; design § 11
- [ ] 15.7 [e2e] Étapes `draw/` : une étape posée entre deux ; deux calques choisis déplacés entre deux ; « Déplacer
      toute l'évolution » ; « Supprimer l'étape » ; « Retirer l'évolution »
- [x] 15.8 [draw] Un amorti pour toute l'évolution : l'avancée de chaque image (l'amorti sur le temps du Début à la
      Fin), l'état entre deux étapes selon leurs avancées ; « D'un coup », « Rebond » ; `setPassage` donne l'amorti à
      toute l'évolution ; un dessin enregistré lu avec l'amorti du premier passage ; tests ; design § 5, § 6
- [x] 15.9 [web] Le bandeau : « ‹ Précédent » / « Suivant › » quand une étape du milieu est entre l'image et le bout,
      l'appui long (2 s) et Maj + Entrée vers le bout, l'infobulle ; l'amorti dans « ▾ » pour toute l'évolution ;
      Aide ; tests ; e2e ; le nom de l'étape entre les deux boutons seulement quand le bandeau a la place de le tenir sur
      une ligne (jamais compact ; d'abord le nom, puis les mots : `motion/oneRow.ts`), comparé en captures avant / après
      (`.ai-docs/arch-004/work/captures/draw-anim/banner/`)
- [x] 15.10 [web] « Mixer » et « Mixer dans l'animation » distincts (libellés, place, infobulles, Aide) ; mixer un
      calque qui évolue garde toute son évolution (cuite) ; « Mixer dans l'animation » d'un calque qui évolue sur toute
      sa plage ; tests d'abord ; e2e
- [x] 15.11 [web] Coller un calque qui évolue : sa plage couvre la portée et toute son évolution (décision 39,
      `onScope` de l'entonnoir) ; test d'abord
- [x] 15.12 [web] Le mode d'un texte dans le « ▾ » du bandeau compact (décision 41) : aucun « Texte ▾ » sur la ligne
      compacte, une section « Texte » du menu du passage (cochée, au clavier), l'infobulle ; le bandeau plein compte le
      mode ; le menu borné à la hauteur de l'éditeur ; tests d'abord ; Aide ; e2e à 360 px sur une ligne ; captures
      avant / après (`.ai-docs/arch-004/work/captures/draw-evo/text-banner/`)
- [x] 15.13 Décisions 42 à 47 (2026-12-11) : dites dans la spec, design.md § 7 et l'Aide (Inverser, Animer ce calque,
      texte centré, Fondu tenu en une étape) ; aucun code

## Décision 40 — les projets dont le Début ne suit plus le calque (2026-12-11)

- [x] 40.1 [draw] `anim/repair.ts` `repairDocument` (l'étape « Début » prend l'état du calque, à chaque niveau),
      appelée par `parseDocument` (qui rend aussi `read`) ; `restoreHistory(present, pas, read)` ; tests sur des
      documents et des pas gardés de la version précédente (`fixtures/reflect-*.json`)
- [x] 40.2 [web] `opened` passe `read` à `restoreHistory` ; test : les projets réparés s'ouvrent et se réenregistrent
- [x] 40.3 [docs] Proposal (décision 40), spec `draw-app` (« Document v2 et anciens projets »), design § 2
