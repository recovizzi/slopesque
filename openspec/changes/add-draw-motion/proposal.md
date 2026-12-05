## Why

Les tests de la version fusionnée du Dessin (APPS-004, 2026-12-05, retours 4 à 7) ont demandé quatre choses que la
première version n'a pas :

> 4. « **Frise à simplifier** : des actions de contrôle pour réappliquer vite à toutes les images ou aux images
>    sélectionnées (actions répétitives entre images). »
> 5. « **Composition** : depuis les actions d'un calque, ouvrir sa propre frise (même durée max que la frise générale),
>    même format de toile, seul l'élément du calque d'origine visible ; l'animer (un texte qui change avec le temps, un
>    vecteur qui bouge…) ; « rendre » la composition, qui devient une animation posée sur l'animation principale ; en
>    cascade. »
> 6. « **Évolution** : une clé de début et une clé de fin, la transition créée automatiquement (texte qui évolue, point
>    d'un vecteur qui se déplace), logique d'images clés mais simple et automatisée. »
> 7. « Maquette **givré** (frost) : l'éditeur en clair en plus de l'actuel sombre […] et décider si un réglage de
>    l'interface (givré / sombre), séparé du thème, est utile. »

Quatre recherches (`.ai-docs/apps-004/round3/research/` : composition, évolution, frise, givré), une proposition
(`DESIGN.md`) et une maquette sur le vrai éditeur (162 captures, contrastes mesurés) ont suivi. L'utilisateur l'a relue
le 2026-12-05 : « elle répond à mes besoins » ; les recommandations sont validées, avec six changements (ci-dessous).
L'UX des nouveaux menus sera jugée en manipulant l'extension.

## What Changes

- **Évolution** : « Faire évoluer » sur un calque fait de son état le **Début** et d'une copie la **Fin** ; on modifie
  la Fin (déplacer, tourner, agrandir, recolorer, bouger des points, changer le texte) ; les images entre deux sont
  **calculées** (rien n'est stocké), avec un **amorti** parmi six. La rotation a un **sens explicite** (horaire,
  antihoraire) et des **tours**. Le texte choisit seul son mode (Compteur, Machine à écrire, Fondu) ou Brouillage. Entre
  deux étapes, déplacer, agrandir et tourner décalent **tout le mouvement**, sans saut.
- **Composition** : « Animer ce calque » met un calque (ou plusieurs : « Animer ensemble ») dans une **composition** —
  un calque `comp` qui contient ses calques et **sa frise**, vivant, modifiable. On y entre (le reste estompé, un fil
  d'Ariane), « **✓ Appliquer** » remonte ; elle joue **en boucle** ou **une fois** dans son parent, en cascade jusqu'à
  **trois niveaux**. « Figer en images » la change en calque animé ; **mixer des compositions** (entre elles ou avec
  d'autres calques) donne un calque animé cuit — la façon de dépasser les limites de calques.
- **Limites** : **10 calques par niveau** (le projet, chaque composition), **40 dans tout le projet**, **profondeur 3**.
- **Frise simplifiée** : une **portée** visible « Image | Sélection | Toutes », la pastille « **Aussi sur** : la
  sélection · toutes » après une action faite sur moins d'images, un « ⋯ » plus court, la plage d'un calque par deux
  poignées et « Visible : sur la sélection | sur toutes ».
- **Interface givrée** : un **bouton de thème** à gauche de « Aide » choisit l'interface de Dessin, « Sombre » (par
  défaut) ou « Givrée », gardée sur l'appareil ; le **verre sombre est durci** (lisible sur un dessin blanc) ; un ton
  de verre général dans la bibliothèque (`--glass-ink`, `[data-glass='frost']`), opaque sous « réduire la transparence »
  et « plus de contraste ».
- **Correction** : à 360 px, la valeur « 60 » du lissage sortait de la barre d'options ; toutes les barres d'options
  tiennent à 360 px et dans un panneau bas.
- **Modèle v2** (`packages/draw`) : le genre `comp`, un champ `motion` sur chaque calque, la migration v1 → v2 sans
  perte (historique gardé compris), la **lentille de niveau**, une recette d'image **récursive et interpolée** :
  éditeur, lecture, miniatures, WebP, APNG et GIF suivent sans nouveau code d'encodage. Le profil gagne `comp`,
  `animation.evolution` et `limits.allLayers` : une activité peut tout éteindre.

## Décisions de l'utilisateur

Les décisions 1 à 41 du change `add-draw-app` restent (non répétées ici).

**Maquette du tour 3 relue (2026-12-05)** — « elle répond à mes besoins » ; les recommandations de `DESIGN.md` § 9
sont validées, **sauf** :

1. **Interface givrée validée entièrement** (les jetons de `DESIGN.md` § 5.2). Un **bouton de thème, à gauche du bouton
   « Aide »** dans la barre du haut de l'éditeur, choisit l'interface de Dessin : « **Sombre** » (par défaut) ou
   « **Givrée** » ; le choix est **gardé sur l'appareil**, persistant, par appareil. Dessin seulement pour l'instant,
   mais construit comme un **ton de verre que l'éditeur reçoit** de son hôte (l'hôte peut l'imposer : pas de bouton
   alors), pour devenir un réglage général plus tard ; la visionneuse d'images garde son verre sombre. Aussi : le verre
   sombre **durci** (≈ 82 % d'opacité, son texte secondaire ≈ 90 %), les deux règles qui lisent `--on-color` là où il
   faut `--accent-text` corrigées, un nouveau jeton `--glass-ink`, et sous `prefers-reduced-transparency` /
   `prefers-contrast: more` un verre opaque sans flou, dans les deux tons ; les fenêtres et menus de l'éditeur prennent
   son ton.
2. **Mixer des compositions est permis** : plusieurs compositions, ou une composition avec d'autres calques (de même un
   calque qui évolue), se mixent en **un seul calque animé** (`frames`), cuit image par image sur la frise du niveau
   selon les règles du mixage (une cellule aplatie par image rendue distincte ; les 40 Mo vérifiés avant). Il **ne se
   rouvre plus comme composition** : la confirmation le dit, l'Aide aussi. C'est ainsi qu'on dépasse les limites de
   calques. « Figer en images » d'une composition est le même mécanisme, à une entrée.
3. **Le bouton de retour n'est pas « Rendre »** : un mot qui dit qu'on valide l'état de la composition pour l'avoir au
   niveau supérieur, **sans idée de blocage** (on pourra la reprendre). Le choix fait ici, « ✓ Appliquer », est à
   confirmer (choix par défaut 1).
4. **Limites** : **40 calques au plus dans tout le projet** ; chaque composition a sa vie : **10 calques** au plus par
   niveau (le projet, chaque composition), **profondeur 3** (trois compositions imbriquées au plus sous le projet ; au
   dernier niveau, « Animer ce calque » est grisé avec sa raison). **Mixer réduit le compte** pour faire de la place.
5. **Entre deux étapes d'une évolution** (sur une image intermédiaire) : **déplacer, redimensionner et tourner** sont
   permis. Chacun s'applique à **tout le mouvement**, pour que l'image courante montre exactement ce que le geste a
   laissé, **sans saut** : position décalée d'autant, échelle multipliée d'autant, rotation tournée d'autant à chaque
   étape. Toute autre modification sur une image intermédiaire reste refusée avec la pastille « Image intermédiaire —
   modifiez le Début ou la Fin ». Avec la portée « Toutes », une modification sur une étape va à toutes les étapes
   (même règle). **La rotation a un sens explicite** : horaire ou antihoraire, et un nombre de **tours**, montrés sur la
   toile et dans les options de l'étape ; **aucun « plus court chemin » caché** (`DESIGN.md` § 3.2 est remplacé) ;
   les cas limites (± 180°, plusieurs tours, une étape sur 0° / 360°, 350° → 10° dans les deux sens) sont testés.
6. **Correction** : à 360 px, la valeur « 60 » du lissage du pinceau sort de la barre d'options (vu dans la
   maquette) ; toutes les barres d'options sont vérifiées à 360 px et dans un panneau bas.

Et les recommandations validées telles quelles :

7. **Composition vivante** : elle reste modifiable (« Ouvrir la composition ») ; « **Figer en images** » est une
   action à part, pour peindre image par image (question 1).
8. **Le temps d'une composition** : « En boucle » ou « Une fois (puis la dernière image) » seulement ; son début par sa
   **plage** ; sa vitesse se règle **dedans** (Durée…, Une image sur deux) ; pas de vitesse ni de décalage à part ;
   « Caler la frise principale » plus tard (question 4).
9. **Évolution** : Début et Fin seulement dans l'interface (Aller-retour ajoute le retour seul) ; **six amortis** :
   Douce, Régulière, Accélère, Ralentit, Rebond, D'un coup (question 5).
10. **Texte** : mode choisi seul (Compteur, Machine à écrire, Fondu) et « Brouillage » en option (question 6).
11. **Frise** : la portée « Image | Sélection | Toutes » **toujours visible** (à 360 px en tête du « ⋯ »), la pastille
    « Aussi sur : la sélection · toutes » après coup, le « ⋯ » raccourci, la portée **revenant à « Sélection » à
    chaque ouverture** (question 8).
12. **Verre sombre durci** tout de suite, même sans le givré (question 10).
13. **Les mots** : « Animer ce calque », « Faire évoluer », « Début » / « Fin », « étape » (jamais « clé », pris par
    la sélection de la frise) (question 11).
14. **Ordre** : Évolution avant Composition ; la frise et le givré en parallèle (question 12).

## Choix par défaut (à confirmer par l'utilisateur)

1. **« ✓ Appliquer »** (l'icône coche et le mot ; infobulle « Appliquer à Projet (Échap) », ou « Appliquer à
   Personnage (Échap) » dans une composition imbriquée). Il dit que l'état de la composition est **pris au niveau du
   dessus** ; aucune idée de fin ni de verrou (contrairement à « Valider », « Terminer ») ; aucune confusion avec
   « Mixer » (contrairement à « Intégrer ») ; juste à toute profondeur (contrairement à « Revenir au projet ») ; assez
   court pour 360 px. La composition reste **vivante** : une seule histoire, ce qu'on fait dedans est déjà dans le
   document ; « Appliquer », Échap et le fil d'Ariane remontent tous ; on peut toujours la rouvrir.
2. **Le bouton de thème** est une **bascule d'un clic** (pas de menu) : une icône de verre à moitié teinté,
   l'infobulle dit l'interface en cours et la suivante (« Interface sombre — passer à la givrée »). Absent quand
   l'hôte impose le ton.
3. **Le sens de rotation** : « horaire » à la création d'une évolution. Un geste de rotation sur une étape **ajoute
   son angle signé** (tours compris, mesuré pendant le geste, jamais ramené dans [0, 360[) au trajet du passage, dont
   le sens et les tours sont relus : partir d'aucune rotation en tournant vers la gauche donne « antihoraire » ; une
   petite retouche vers la gauche d'un quart de tour horaire reste horaire (60° au lieu de 90°), au lieu de faire
   basculer tout le trajet (− 300°). Aucun autre geste ne change le sens.
4. **Le compte des 40 calques** : chaque calque de l'arbre, une composition comprise (elle compte pour 1 dans son
   parent, ses calques en plus) ; les tampons mixés dans des images ne comptent pas. « Animer ce calque » ajoute donc
   un calque au total.
5. **La frise d'une composition à sa création** : une copie des images de la **plage** du calque (mêmes durées,
   nouveaux identifiants, uniques dans tout le document), « En boucle » ; rien ne bouge à l'écran.
6. **Une composition dans un projet fixe** naît avec une image de 100 ms et y montre sa première image ; en remontant
   (« Appliquer », Échap, le fil), un parent fixe ou d'une seule image prend les durées de la composition (le projet
   devient animé), en un pas annulable.
7. **Mixer ce qui varie dans le temps** : toute entrée qui varie (composition, calque qui évolue, calque animé) donne
   un calque animé cuit ; des plages différentes sont alors permises (le résultat les couvre). « Mixer dans
   l'animation » d'un calque qui évolue pose dans chaque image visée un tampon de son état calculé ; d'une
   composition, aplatit les cellules visées avec son image.
8. **« Figer en images »** garde la transformation, l'opacité, le masque, les effets, la plage et l'évolution de la
   composition : seules ses images internes sont cuites.
9. **« Voir le reste »** (le reste du projet estompé à 30 % ou caché) : une entrée cochable du « ⋯ Plus d'outils »,
   montrée dans une composition seulement ; estompé par défaut.
10. **Échap** remonte d'un niveau quand il n'a rien d'autre à faire (aucun calque choisi, aucun geste en cours, aucun
    menu ouvert).
11. **Double-clic** sur une composition (sur la toile ou sur sa ligne) l'ouvre.
12. **« Faire évoluer »** agit sur un calque à la fois (grisé avec plusieurs calques choisis).
13. **Le ✕ du bandeau** d'évolution supprime l'évolution en gardant l'état de l'image courante (infobulle le disant ;
    un Annuler la rend).
14. **Plus de deux étapes** (après Aller-retour) : le bandeau dit « Début », « 2 », « 3 »…, « Fin » ; au-delà de quatre
    étapes, « ‹ Étape 2/5 › ».
15. **La portée « Toutes » sur une étape** : position, taille et rotation décalent tout le mouvement (la règle de la
    décision 5) ; toute autre propriété prend la nouvelle valeur à toutes les étapes.
16. **Hors des étapes** (avant le Début, après la Fin) : comme sur une image intermédiaire.
17. **« Ajouter des images »** : proposé quand l'évolution couvrirait moins de 3 images ; 1 s à **10 images par
    seconde** par défaut (15, 25 au choix), insérées après le Début ; « Garder ces images » passe outre.
18. **Les tours** : de 0 à 20.
19. **Huit étapes au plus** (le modèle) : un Aller-retour qui en ferait plus est refusé (« 8 étapes au plus »).
20. **Ce qui n'évolue pas** (masque, effets, traits d'encre, cellules, nom, verrou) se modifie à toute image : c'est le
    calque ; seuls les champs qui évoluent sont propres à une étape.
21. **Les 40 Mpx décodés** restent une limite de l'**import** d'une animation (son admission, inchangée, où qu'elle
    entre) ; les images rendues des compositions vivent dans un cache borné, hors compte.
22. **Le fil d'Ariane** commence par « Projet » ; à 360 px, « ‹ Étoile » et des points de niveau (●●○).

## Hors périmètre / plus tard

- « Caler la frise principale » (couper les images du parent aux instants où une composition change).
- Une trajectoire courbe (une étape du milieu), « Décaler les points » d'un vecteur, des étapes ajoutées à la main
  au-delà de Début et Fin, l'évolution du masque et des effets.
- Les symboles partagés (une composition utilisée plusieurs fois), « Défaire la composition », glisser un calque dans
  une composition existante.
- Sélection discontinue dans la frise (Ctrl + clic) ; déplacer le contenu des cellules d'un calque animé.
- « Convertir en images » d'un calque qui évolue (hors mixage).
- Un réglage général du ton du verre (visionneuse comprise), un mode « Auto ».

## Impact

- Specs : `draw-app` (Évolution, Composition, limites, mixage cuit, frise, interface givrée, barres d'options à
  360 px, Aide, profil) ; `ui-library` (ton du verre sombre et givré, `--glass-ink`, verre durci, transparence réduite
  et contraste, fil d'Ariane, corrections `--accent-text`).
- `packages/draw` : **document v2** (`motion`, `comp`) et sa migration (documents et historique gardé), la lentille de
  niveau, la recette récursive et interpolée, l'interpolation (amortis, OKLab, rotation à sens, échelle en
  logarithme, appariement des tracés, texte), les opérations d'évolution et de composition, le mixage cuit, les
  limites et le poids sur l'arbre, l'historique par niveau, le profil.
- `apps/web` : l'éditeur (niveaux, bandeau, fil d'Ariane, ligne et menu d'une composition, fantôme et trajectoire,
  portée et « Aussi sur », rendu récursif et cache des images de composition, ton du verre), l'application Dessin (la
  préférence sur l'appareil, `lib/device.ts`), `design/` (ton du verre, `Breadcrumb`, icônes).
- `tests/e2e` : des étapes `draw/` pour chaque geste nouveau ; les captures du kit.
- **Base IndexedDB** inchangée (version 2) : un projet v1 s'ouvre, migré, et s'enregistre en v2 à la sauvegarde
  suivante. Rien côté serveur ni protocole ; aucune dépendance nouvelle.
