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
  deux étapes, un geste **pose une étape** sur l'image ; « Déplacer toute l'évolution » décale tout le mouvement, sans
  saut ; « Supprimer l'étape », « Retirer l'évolution » depuis le menu du calque.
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
5. *(Remplacée par les décisions 31 et 32 du 2026-12-10.)* **Entre deux étapes d'une évolution** (sur une image intermédiaire) : **déplacer, redimensionner et tourner** sont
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
9. **Évolution** (l'amorti : décision 37) : Début et Fin seulement dans l'interface (Aller-retour ajoute le retour seul) ; **six amortis** :
   Douce, Régulière, Accélère, Ralentit, Rebond, D'un coup (question 5).
10. **Texte** : mode choisi seul (Compteur, Machine à écrire, Fondu) et « Brouillage » en option (question 6).
11. **Frise** : la portée « Image | Sélection | Toutes » **toujours visible** (à 360 px en tête du « ⋯ »), la pastille
    « Aussi sur : la sélection · toutes » après coup, le « ⋯ » raccourci, la portée **revenant à « Sélection » à
    chaque ouverture** (question 8).
12. **Verre sombre durci** tout de suite, même sans le givré (question 10).
13. **Les mots** : « Animer ce calque », « Faire évoluer », « Début » / « Fin », « étape » (jamais « clé », pris par
    la sélection de la frise) (question 11).
14. **Ordre** : Évolution avant Composition ; la frise et le givré en parallèle (question 12).

**Revue du tour 3 (2026-12-06)** — le givré et les nouveaux outils sont validés (« fonctionnent très bien », « très
proche d'être prêt ») ; sept retours, à faire au tour 4 (M15) :

15. **Replier le panneau des calques** : un bouton le replie sur son titre « Calques » et son nombre, pour gagner de la
    place ; un second clic le déplie. L'état est **gardé sur l'appareil**, comme le ton du verre : l'hôte le donne à
    l'éditeur et garde ce qu'il en reçoit.
16. **La portée « Image | Sélection | Toutes » passe dans le « ⋯ » de la frise**, en tête, groupe titré, à toute
    largeur, pour laisser la place aux images (**remplace la décision 11** : elle n'est plus toujours visible).
17. **La portée donne la présence d'un nouveau calque** : un calque dessiné, collé ou importé est visible sur l'image
    courante, la sélection ou toutes les images, selon la portée — sans passer par le réglage « Visible » du calque,
    dont l'usage n'était pas clair.
18. **Copier, coller des calques** (Ctrl+C, Ctrl+V ; « Copier », « Coller » dans le menu d'un calque) pour recréer un
    calque sur d'autres images, en plus de Ctrl+D (qui garde ses usages). Coller une image venue d'ailleurs marche
    toujours.
19. **La frise au clavier** : quand elle a le focus, ← et → vont une image en arrière ou en avant, Début et Fin à la
    première et à la dernière.
20. **Enchaîner une évolution** : sur une évolution, un bouton du bandeau enchaîne un nouveau passage depuis la Fin
    (son départ est l'état de la Fin), dont on choisit toujours la longueur : une évolution continue qui change
    ensuite.
21. **« En boucle » / « Une fois »** d'une composition : seulement dans le menu du calque ; plus de badge sur sa ligne.

**Tests du tour 4 (2026-12-06)** — **validés** : « Enchaîner » (entièrement fonctionnel), le reste du tour, et **tous
les choix par défaut des tours 3 et 4** (1 à 29 ci-dessous, qui deviennent des décisions) ; cinq retours, faits au tour
5 (M16) :

22. **La portée en sélecteur segmenté** : « Image | Sélection | Toutes » reprend la présentation d'avant, trois boutons
    groupés où le choix **glisse** de l'un à l'autre (`Segmented`), pour qu'on lise un seul choix parmi trois et lequel
    est pris ; sa place (en tête du « ⋯ » de la frise, groupe titré) ne change pas.
23. **Le menu d'un calque en sections titrées**, comme le « ⋯ » de la frise : ses actions rangées par sens sous un titre
    (« Édition », « Animation », « Lecture », « Calque »), « En boucle » / « Une fois » montrés comme **un seul choix**
    sous le titre « Lecture ». Même rangement pour chaque genre de calque et pour plusieurs calques choisis.
24. **Le calque choisi garde la prise** (outil Sélection, et tout outil qui prend un calque) : un appui dans son cadre
    ou sur ses poignées (le corps, les poignées de taille, la poignée de rotation) agit sur lui, même sous un calque
    plus grand ; un appui hors de lui rend la priorité à l'ordre des calques (et peut en choisir un autre). Aussi dans
    une composition.
25. **La longueur en secondes ou en images** dans « Faire évoluer » (la fenêtre « Ajouter des images ») et
    « Enchaîner » : un clic sur l'**unité** passe de « s » à « images » et inversement, la valeur **convertie** (2 s à
    10 images/s = 20 images), pour régler image par image une évolution très courte ; à côté du champ, l'unité et le
    **taux** (« 10 images/s »). « Ajouter des images » garde son choix de fréquence (elle crée aussi l'évolution :
    décision 28) ; « Enchaîner » ne la change pas, il **rappelle** celle choisie au lancement de l'évolution du calque.
26. **Le bandeau d'évolution prend la largeur de son contenu** (aucun retour à la ligne), sans se caler sur la place
    laissée par le panneau des calques, comme le menu des formes de l'outil de forme ; il garde sa place en haut ; à
    360 px, il reste dans le panneau.

**Tests du tour 5 (2026-12-06)** — le reste est validé (« parfait »).

27. **Une évolution rend le calque visible sur sa durée** dès sa création (« Faire évoluer », y compris après « Ajouter
    des images »), comme « Enchaîner » le fait déjà : la plage du calque s'étend pour couvrir du Début à la Fin (une
    plage vide devient Début → Fin ; un calque sur toutes les images ne change pas). Un calque visible par défaut
    seulement : l'utilisateur peut ensuite réduire sa plage.

**Test manuel (2026-12-10, l'utilisateur)** — plusieurs calques qu'on fait évoluer l'un après l'autre ajoutaient des
images à chaque fois (l'éditeur, sur la Fin de l'évolution d'avant, prenait cette dernière image pour Début : moins de
3 images, « Ajouter des images ») ; la frise grandissait sans fin. Une première correction réutilisait d'office les
images existantes ; à l'essai, l'utilisateur veut choisir la durée de chaque évolution, comme « Enchaîner » le fait
déjà (« en réaffichant bien le menu et en utilisant les images existantes comme je le souhaitais »), et faire évoluer
un groupe de calques.

28. **« Faire évoluer » demande sa durée à chaque fois**, comme « Enchaîner », **dans la fenêtre d'avant** :
    « remettre l'ancienne interface et fonctionnalité pour la création de l'évolution » (après un premier essai d'une
    fenêtre nouvelle sans choix du rythme, jugé une régression). Sans sélection de plusieurs images sur la frise, la
    fenêtre « Ajouter des images » s'ouvre à chaque évolution, la première comme les suivantes, sur un projet fixe
    comme animé ; rien n'est appliqué d'office. Ses champs restent ceux d'avant : la durée (unité s / images), les
    **images par seconde** (10, 15 ou 25), « Garder ces images » et le bouton d'envoi. L'évolution part de l'**image
    courante** (un projet fixe : la première) et couvre la durée choisie, le Début compté ; les images qui suivent sont
    **réutilisées** et **gardent leur durée** ; seules celles qui dépassent la fin de la frise sont **ajoutées** à la
    fin, de la durée du rythme choisi. Ce qui change dans la fenêtre, parce que ce n'est plus « trop peu d'images » :
    la première ligne dit d'où part l'évolution (« L'évolution part de l'image 4. », « Le dessin devient une
    animation. », « …, pour les 2 calques choisis. ») ; la note dit les images couvertes, celles ajoutées à la fin et,
    quand leur durée n'est pas celle du rythme choisi, que les images existantes gardent la leur (« Images 4 → 13 :
    3 images ajoutées à la fin de la frise ; les images existantes gardent leur durée ») ; le bouton d'envoi dit
    « Ajouter » quand des images sont ajoutées, « Faire évoluer » sinon ; « Garder ces images » fait évoluer jusqu'à la
    dernière image de la frise sans en ajouter (grisé sur la dernière image : « Aucune image après le Début »). Comme
    avant, la fenêtre garde la durée et le rythme écrits la fois d'avant (1 s à 10 images/s la première fois). Une
    **sélection de plusieurs images** sur la frise reste un choix explicite : l'évolution la couvre sans fenêtre (moins
    de 3 images : la fenêtre, qui insère les images après le Début, choix 17). « Enchaîner » ne change pas (il n'a
    jamais eu de choix du rythme : décision 25).
29. **Faire évoluer un groupe** : avec plusieurs calques choisis, « Faire évoluer » est offert quand **chacun** pourrait
    évoluer seul (ni verrouillé, ni en évolution) ; tous reçoivent la **même** évolution — le même Début (l'image
    courante), la même durée (une seule fenêtre), la même Fin, les images ajoutées une fois, un seul pas d'annulation —,
    puis restent choisis sur la Fin, où les déplacer, agrandir, tourner ou recolorer change la Fin de chacun. Grisé, la
    raison nomme le calque qui bloque (« Calque verrouillé : Ballon », « Évolue déjà : Ballon »). Une composition est un
    seul calque : elle évoluait déjà comme tel (sa position, sa taille, sa rotation, son opacité).

**Test manuel (2026-12-10, l'utilisateur, 2)** — « lorsque j'attrape plusieurs éléments je déplace leur groupe au lieu
de déplacer les images pour l'évolution » ; « lorsque je déplace un calque au milieu d'une évolution cela doit créer une
nouvelle key afin que l'on ne change pas les keys déjà placées » ; dans les paramètres d'un calque, une action « pour
cette fois sélectionner le calque au complet pour le déplacer sans affecter son évolution […] mais par défaut on doit
bien prendre l'élément » ; « une option pour dés-animer un calque » ; « retirer une keyframe […] depuis les paramètres
pour être clair » ; « Ctrl + G […] pour grouper/mixer des calques ». Les décisions 30 à 38 (2026-12-10,
l'utilisateur) ; les points marqués « (question n) » ont été confirmés par l'utilisateur, sauf la question 4
(décision 37) et la question 5 (décision 35, annulée).

30. **Plusieurs calques choisis** : un geste sur la toile (déplacer, agrandir, tourner, les flèches) agit sur
    l'évolution de **chacun** exactement comme sur un calque seul (son étape sur cette image, ou une étape créée :
    décision 31) ; un calque choisi qui n'évolue pas bouge comme avant. Un seul pas d'annulation.
31. **Modifier entre deux étapes crée une étape** (remplace la décision 5 et le choix 16) : sur une image qui n'est pas
    une étape, un geste sur un calque qui évolue (déplacer, agrandir, tourner, et toute autre propriété qui évolue :
    question 1) **pose une étape sur cette image**, avec l'état que le geste a laissé ; les étapes déjà placées ne
    changent pas. Le passage coupé devient deux passages, qui gardent son sens, ses tours partagés selon l'angle
    parcouru ; l'amorti reste celui de toute l'évolution (décision 37). Avant le Début ou après la Fin, l'étape posée
    devient le nouveau Début ou la
    nouvelle Fin, l'évolution s'étendant jusqu'à elle (question 2). À 8 étapes, le geste est refusé (« 8 étapes au
    plus »). La portée « Toutes » garde son sens : le geste va à toute l'évolution, sur une étape comme entre deux
    (question 3). La pastille « Image intermédiaire — modifiez le Début ou la Fin » disparaît (question 1).
32. **« Déplacer toute l'évolution »** (menu du calque, section Animation, un calque qui évolue ou plusieurs) : pour le
    **prochain geste** seulement, déplacer, agrandir ou tourner décale **toutes les étapes ensemble** (la règle de
    l'ancienne décision 5 : position décalée d'autant, échelle multipliée, rotation tournée, sans saut), sans changer
    la forme du mouvement. La barre d'options le montre (« Toute l'évolution » et un ✕) ; il prend fin à la fin du
    geste, à Échap, au ✕, quand le choix des calques change ou qu'on change d'image. Par défaut, prendre un calque agit
    sur son évolution (décisions 30, 31).
33. **« Retirer l'évolution »** (menu du calque, section Animation) : le calque perd son évolution et garde, sur toutes
    les images que l'évolution couvrait, l'**état de l'image courante** ; un seul pas d'annulation ; plusieurs calques
    choisis : chacun. Le ✕ du bandeau fait la même chose (son infobulle le dit avec ces mots). Ne se confond pas avec
    « Animer ce calque » (qui fait une composition).
34. **« Supprimer l'étape »** (menu du calque, section Animation) : supprime l'étape de l'image courante ; le passage
    d'avant va jusqu'à l'étape suivante. Grisé avec sa raison : « Aucune étape sur cette image », ou « Une évolution
    garde 2 étapes — Retirer l'évolution » quand il n'en resterait qu'une. Le menu du ◆ la propose aussi.
35. *(Annulée.)* ~~Ctrl + G groupe les calques choisis~~ : l'utilisateur ne connaissait pas Ctrl + E ; « je valide le
    fait de conserver Ctrl+E comme Photoshop si c'est déjà en place et on annule cette demande ». Ctrl + E reste
    « Mixer les calques choisis » ; aucun Ctrl + G.
36. **Les boutons du bandeau s'adaptent** : avec plus de deux étapes, le bandeau montre **deux boutons**, ceux d'avant,
    qui changent selon les étapes qui restent jusqu'au bout. Celui de gauche dit « **◆ Début** » quand l'étape d'avant
    est le Début (ou qu'on y est : enfoncé), sinon « **‹ Précédent** » et amène à l'étape d'avant ; celui de droite
    « **Fin ◆** » ou « **Suivant ›** » de même ; sur une image entre deux étapes, rien d'enfoncé. Avec deux étapes,
    rien ne change (« ◆ Début | Fin ◆ »). **Un appui de plus de 2 secondes** sur « Précédent » ou « Suivant » amène
    directement au bout (le Début ou la Fin) ; au clavier, **Maj + Entrée** (ou Maj + Espace) sur le bouton fait de
    même, et l'infobulle le dit (« Étape d'avant — appui long ou Maj : le Début »). Remplace les étapes numérotées du
    bandeau (« Début », « 2 », « 3 », « Fin ») et « ‹ Étape 2/5 › » (choix par défaut 14) ; le ◆ de chaque étape reste
    sur la barre de plage de la frise. « Il doit s'adapter pour être Précédent ou Suivant quand on est sur une étape
    intermédiaire et qu'on n'atteint pas la keyframe du début ou de la fin pour naviguer entre les keyframes, et cliquer
    plus de 2 secondes le bouton amène aux extrémités directement. » Le nom de l'étape entre les deux boutons (« 2 »,
    « Étape 2/5 ») a été proposé ; l'utilisateur (2026-12-10) : « il faut vérifier si on met l'étape entre
    Début/Précédent et Fin/Suivant ça reste lisible, clair et ça tient dans la largeur, car je pense que juste les deux
    boutons existants mais changeant entre les options en fonction du nombre d'étapes restantes jusqu'à la limite, et
    avec l'appui long on va directement à l'extrême » : **les deux boutons seuls** par défaut ; le nom au milieu reste
    une variante, montrée en captures (étroit et large, clair et sombre, 2, 3 et 5 étapes). Après les captures,
    l'utilisateur (2026-12-10) tranche : **le nom s'adapte à la place** — dans un panneau étroit, aucun nom entre les
    deux boutons (il y est peu net et fait passer le bandeau à la ligne) ; en grand, le nom de l'étape (« 2 »,
    « Étape 2/5 ») est un plus et se montre. Il ne se montre que quand le bandeau a la place de le tenir sur une ligne ;
    rien ne passe jamais à la ligne.
37. **Un amorti pour toute l'évolution** (question 4, remplace l'amorti par passage) : « la vitesse de réalisation de
    l'évolution reste basée sur la courbe sélectionnée et est partagée sur l'animation et non sur le passage entre deux
    keyframes car on souhaite faire simple pour commencer et avec deux calques on peut segmenter cela si on en a
    besoin ». L'amorti choisi (bandeau « Douce ▾ », menu du ◆) vaut **du Début à la Fin** : l'avancée de l'évolution
    sur une image est l'amorti appliqué au temps écoulé depuis le Début (rapporté à la durée jusqu'à la Fin) ; chaque
    étape a l'avancée de son image, et une image entre deux étapes prend l'état entre elles selon son avancée. Avec
    deux étapes, rien ne change. Poser une étape sur l'état qu'une image montre ne change aucune autre image. Le
    **sens** et les **tours** de la rotation restent ceux de chaque passage (on peut tourner dans un sens puis dans
    l'autre). Un dessin enregistré dont les passages ont des amortis différents se lit avec l'amorti du **premier
    passage** (celui qui part du Début) ; aucun dessin n'est perdu.
38. **« Mixer » et « Mixer dans l'animation »** se distinguent clairement : libellés, place dans le menu, infobulles et
    Aide disent ce que fait chacun. **Correction** : mixer un calque qui évolue avec un autre calque ne gardait que
    l'image courante ; il garde désormais **toute son évolution**, cuite image par image (le choix par défaut 7 : un
    calque animé cuit), sans la rendre modifiable comme une évolution (le résultat est un calque animé, plus un calque
    qui évolue). « Mixer dans l'animation » d'un calque qui évolue le mixe sur toutes les images de son évolution
    (sa plage), quelle que soit la portée, son libellé disant lesquelles (validé par l'utilisateur le 2026-12-10). « Il faudra bien […] faire la différence entre mixer dans l'animation et mixer deux calques dans le
    doc car aujourd'hui dû à un bug […] seule l'image actuelle est ajoutée […] et non l'évolution propre complète. »
39. **« Copier, coller » : un calque collé qui évolue est visible sur la portée et sur toute son évolution**
    (2026-12-11, l'utilisateur). Quelle que soit la portée (« Image », une petite « Sélection »), la plage d'un calque
    collé qui évolue est l'union des images de la portée et de la plage de ses étapes (de la première à la dernière) ;
    avec « Toutes », aucune plage ; un calque collé qui n'évolue pas garde la portée seule.
40. **Les projets dont le Début ne suit plus le calque s'ouvrent de nouveau** (2026-12-11, l'utilisateur) : un projet
    enregistré par une version précédente après une modification sur l'image du Début (le calque changé, son étape
    « Début » restée l'ancienne) ou après le collage d'un calque qui évolue là où rien d'autre n'évoluait (le calque
    gardant l'état de l'image copiée) était refusé à l'ouverture (« Ce projet ne s'ouvre pas. ») ; il est **réparé à la
    lecture, sans perte**. Règle : l'étape « Début » prend l'état du calque — ce que montraient l'image du Début et
    celles d'avant —, comme une modification faite sur cette étape aujourd'hui (son image, son amorti, le mode du texte
    gardés ; une rotation lue par le plus court chemin, le passage suivant gardant sa Fin ; des étapes vecteurs si le
    calque est devenu un vecteur avec l'outil Points) ; le calque et les autres étapes ne changent pas, les images entre
    le Début et l'étape suivante sont recalculées. Les deux causes ne se distinguent pas dans le document (l'état
    collé peut être exactement celui qu'une modification du Début aurait laissé) : une seule règle, qui ne perd jamais
    une modification de l'utilisateur. Cela vaut à chaque niveau (compositions comprises) et pour les pas gardés
    (Annuler retrouve des états réparés de même) ; le projet réparé s'enregistre à la modification suivante (la base ne
    change pas de format). Ce qui ne se répare pas reste refusé : des étapes hors de la frise de leur niveau ou dans le
    désordre, de deux genres, ou d'un genre que le calque ne peut pas prendre.
41. **Le mode d'un texte dans le « ▾ » du bandeau compact** (2026-12-11, l'utilisateur) : dans un panneau étroit
    (360 px), le bandeau de l'évolution d'un texte passait sur deux lignes à cause de son réglage « Texte ▾ ». Dans le
    bandeau **compact** (panneau étroit ou bas, ou bandeau plein trop large pour sa place), « Texte ▾ » quitte la ligne
    et devient une section « **Texte** » du menu « ▾ » du passage (après l'amorti et la rotation), le mode choisi coché,
    joignable au clavier (↑ ↓) ; l'infobulle du « ▾ » compact le dit (« Amorti : Douce · Texte :
    Fondu »). En grand, « Texte : Automatique (Compteur) ▾ » reste sur la ligne comme avant. La largeur du bandeau
    plein compte le mode : trop large avec lui, le bandeau passe compact et le mode va dans « ▾ ». La règle de la
    décision 36 vaut pour tout contenu (cinq étapes, « Formes trop différentes : fondu »…) : **rien ne passe jamais à
    la ligne**, à aucune largeur. Le menu « ▾ » ne dépasse jamais la hauteur de l'éditeur : ses sections défilent.
42. **Une forme qui change de sorte entre deux étapes reste « vecteur à chaque étape »** (2026-12-11, l'utilisateur) :
    rien ne change ; la règle de design.md § 5.3 (toutes les étapes deviennent des vecteurs) est confirmée.
43. **« Inverser » échange Accélère et Ralentit** (2026-12-11, l'utilisateur) ; « Rebond » et « D'un coup » sont gardés
    tels quels (leurs courbes ne sont pas symétriques : le retournement n'est pas exact pour eux). L'évolution ne
    joue donc « exactement à l'envers » qu'avec les autres amortis.
44. **« Animer ce calque » d'un calque dont la plage coupe l'évolution** (2026-12-11, l'utilisateur) : avec un amorti
    non linéaire (Douce, le défaut), les images du milieu peuvent bouger légèrement (un seul amorti pour toute
    l'évolution, décision 37) ; exact aux bornes et avec « Régulière ».
45. **Texte « Machine à écrire » centré ou aligné à droite** (2026-12-11, l'utilisateur) : à la première image après
    le Début, le texte commun peut sauter, la frappe étant mise en page comme le texte entier (design.md § 5.4) ;
    accepté, dit dans l'Aide.
46. **« Fondu » et « Brouillage » tenus en une seule étape** (une étape posée en plein passage, « Retirer
    l'évolution », la borne d'une composition) (2026-12-11, l'utilisateur) : l'image prend le texte le plus visible,
    opaque ; inévitable, dit dans l'Aide.
47. **Un groupe de calques qui évoluent ensemble n'a pas de bandeau** (2026-12-11, l'utilisateur) : chaque ligne de
    calque garde son ◆ ; voulu, inscrit dans la spec (exigence « Évolution : le bandeau et les étapes »).
48. **Le titre de la fenêtre de l'évolution** (2026-12-14, l'utilisateur) : « Ajouter des images » quand l'évolution
    ajoute des images à la frise, « **Faire évoluer** » quand elle n'en ajoute aucune (le bouton de validation dit
    déjà la même chose) ; la fenêtre garde la dernière durée et la dernière cadence saisies, même fermée sans valider.

## Choix par défaut (validés le 2026-12-06, tests du tour 4)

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
12. **« Faire évoluer »** agit sur un calque à la fois (grisé avec plusieurs calques choisis) ; remplacé par la décision
    29 des décisions de l'utilisateur (un groupe).
13. **Le ✕ du bandeau** d'évolution supprime l'évolution en gardant l'état de l'image courante (infobulle le disant ;
    un Annuler la rend).
14. **Plus de deux étapes** (après Aller-retour ; complété par la décision 36) : le bandeau dit « Début », « 2 », « 3 »…, « Fin » ; au-delà de quatre
    étapes, « ‹ Étape 2/5 › ».
15. **La portée « Toutes » sur une étape** : position, taille et rotation décalent tout le mouvement (la règle de la
    décision 5) ; toute autre propriété prend la nouvelle valeur à toutes les étapes.
16. **Hors des étapes** (avant le Début, après la Fin) : comme sur une image intermédiaire (remplacé par la décision 31 :
    l'étape posée devient le Début ou la Fin).
17. **« Ajouter des images »** : proposé quand une sélection de la frise couvre moins de 3 images (décision 28 des
    décisions de l'utilisateur) ; 1 s à **10 images par seconde** par défaut (15, 25 au choix), insérées après le
    Début ; « Garder ces images » passe outre.
18. **Les tours** : de 0 à 20.
19. **Huit étapes au plus** (le modèle) : un Aller-retour qui en ferait plus est refusé (« 8 étapes au plus »).
20. **Ce qui n'évolue pas** (masque, effets, traits d'encre, cellules, nom, verrou) se modifie à toute image : c'est le
    calque ; seuls les champs qui évoluent sont propres à une étape.
21. **Les 40 Mpx décodés** restent une limite de l'**import** d'une animation (son admission, inchangée, où qu'elle
    entre) ; les images rendues des compositions vivent dans un cache borné, hors compte.
22. **Le fil d'Ariane** commence par « Projet » ; à 360 px, « ‹ Étoile » et des points de niveau (●●○).

Choix du tour 4 (revue du 2026-12-06) :

23. **Replier les calques** : un bouton chevron à droite du titre du panneau ; replié, le panneau ne garde que son
    icône, « Calques », le nombre (« 7/10 ») et ce bouton. Le temps de renommer un calque (F2) ou d'ouvrir son menu
    (« Mixer… » d'une limite), il se déplie, sans changer le choix gardé. À 360 px et dans un panneau bas, les calques
    sont déjà la pastille « Calques 7/10 » (leur forme repliée) qui ouvre le tiroir : rien n'y change. Un hôte qui ne
    garde pas l'état laisse le bouton marcher le temps de l'ouverture.
24. **La portée dans le « ⋯ »** : « Appliquer à : Image | Sélection | Toutes » en tête du menu, à toute largeur. Elle
    se voit hors du menu seulement quand elle n'est pas « Sélection » (le défaut, rouvert à chaque projet) : un petit
    badge « Image » ou « Toutes » à côté du « ⋯ », et l'infobulle du « ⋯ » la dit (« Actions sur les images — portée :
    Toutes »). Le badge est là parce qu'une portée oubliée change où vont les traits et les nouveaux calques ; le
    défaut n'a pas besoin de marque.
25. **Le réglage « Visible »** du menu d'un calque devient **une entrée** qui donne aux calques choisis les images de
    la portée, son libellé disant lesquelles : « Visible sur l'image 5 », « Visible sur les images 8 → 20 », « Visible
    sur toutes les images » (cochée quand c'est déjà le cas). Un seul mot, la portée, pour la présence d'un calque
    nouveau ou existant ; les deux poignées de sa barre l'ajustent ensuite.
26. **Ce qui suit la portée** : un calque **dessiné** (formes, plume, texte, pinceau sur aucun calque d'encre, zone
    floue), **collé** (Ctrl+V) ou **importé** (une image, un SVG, collés ou déposés). Ce qui ne la suit pas : un calque
    **dupliqué** (Ctrl+D, « Dupliquer ») garde la présence de l'original — Ctrl+D « a d'autres usages », copier et
    coller sert à recréer un calque sur d'autres images ; une animation importée, « Animer », une composition créée et
    un mixage gardent leur propre temps. Le pinceau ne trace jamais dans un calque d'encre invisible sur l'image
    courante : un nouveau calque est fait, sur la portée.
27. **Copier, coller** : Ctrl+C (et « Copier ») garde une copie des calques choisis dans l'éditeur et écrit dans le
    presse-papiers du système une **marque** (un type à nous, `application/x-slopesque-layers`, portant le numéro de
    cette copie ; aucun texte). Ctrl+V colle les calques quand le presse-papiers porte encore la marque de la dernière
    copie ; sinon c'est le collage d'une image d'avant. Toute copie faite ailleurs depuis (une image, un texte)
    remplace la marque : aucune heure à comparer, aucun doute possible. « Coller » du menu colle la copie de l'éditeur.
    Les copies ont de nouveaux identifiants, le même nom, la même place sur la toile, entrent en haut de la liste,
    choisies, en un pas d'annulation ; les limites (10 par niveau, 40 en tout, la profondeur des compositions) les
    refusent comme toute addition. Dans un autre niveau, les images d'une évolution ou d'un calque animé suivent leur
    rang ; dans un niveau fixe, une évolution garde l'état de l'image copiée, et un calque animé est refusé (« Un
    calque animé se colle dans une animation »). La copie vit le temps de l'ouverture du projet.
28. **La frise au clavier** : un clic ou Tab met le focus sur l'image courante (un anneau d'accent) ; ←, → changent
    d'image (le focus suit), Début et Fin vont aux bouts, **Maj + ← / →** étendent la sélection. Ces flèches ne
    déplacent plus le calque choisi tant que la frise a le focus ; partout ailleurs, rien ne change.
29. **« Enchaîner »** (infobulle « Enchaîner une évolution depuis la Fin ») ouvre une fenêtre « Enchaîner une
    évolution » : le **nombre d'images** du nouveau passage (par défaut celui du passage d'avant). Il prend les images
    qui suivent la Fin, puis ajoute à la fin de la frise celles qui manquent (de la durée de l'image de la Fin), dans
    les limites de la frise (la fenêtre dit combien tiennent). Une nouvelle étape, copie de la Fin, est posée sur la
    dernière ; l'ancienne Fin devient une étape du milieu (« 2 ») ; le passage prend le dernier amorti choisi, sens
    horaire, aucun tour ; la plage du calque s'étend jusqu'à elle ; l'éditeur va sur la nouvelle Fin. Un pas
    d'annulation. Grisé à 8 étapes (« 8 étapes au plus ») ou sur un calque verrouillé.

## Choix par défaut du tour 5 (à confirmer par l'utilisateur)

30. **Les sections du menu d'un calque**, dans cet ordre (une section sans entrée ne se montre pas) : le nom du calque
    (« 3 calques » pour plusieurs), puis **Édition** (Copier, Coller, Dupliquer, Renommer), **Animation** (« Ouvrir la
    composition » ou « Animer ce calque » / « Animer ensemble », « Faire évoluer », « Figer en images », « Visible sur
    … », « Mixer dans l'animation »), **Lecture** (une composition seule : « En boucle | Une fois », un sélecteur
    segmenté, l'infobulle de « Une fois » disant « puis la dernière image »), **Calque** (« Mixer… », la rangée
    Combiner, Pixelliser, Bloquer les proportions, Monter, Descendre, Supprimer en dernier). Un choix de « Lecture »
    laisse le menu ouvert (on voit le choix glisser), comme la portée.
31. **Les sections d'un menu** sont une pièce de la bibliothèque (`MenuSection` : un titre court et discret
    — en petits caractères atténués, sans capitales, pour ne pas le confondre avec le nom du calque en tête —, un groupe nommé pour les lecteurs d'écran) ; les autres menus titrés du Dessin (« Ordre » de la frise,
    « Amorti », « Rotation », « Texte ») la prennent aussi. Un choix dans un menu (`Segmented` en menu) : ses options
    sont des **entrées radio du menu** (↑ ↓ les atteignent, ← → changent le choix), « Sens : horaire | antihoraire »
    compris.
32. **La prise du calque choisi** vaut pour l'outil Sélection (le corps, les poignées) et pour l'outil Points (un appui
    dans le cadre du calque choisi le garde, au lieu de choisir celui du dessus) ; plusieurs calques choisis : la
    sélection entière, comme avant. Le double-clic (ouvrir une composition, écrire un texte) et la gomme gardent l'ordre
    des calques.
33. **La longueur** s'ouvre dans son unité d'avant : « Ajouter des images » en **secondes** (1 s à 10 images/s la
    première fois, puis la durée, l'unité et la fréquence écrites la fois d'avant : décision 28), « Enchaîner » en
    **images** (le passage d'avant) ; l'unité choisie n'est pas gardée d'une fenêtre à l'autre. Les images sont des
    entiers ; les secondes s'écrivent avec deux décimales au plus (« 0,07 s ») ; une conversion se range dans les
    limites (au moins 2 images pour une évolution, 1 image enchaînée, au plus ce que la frise tient). Le taux est la
    fréquence choisie (10, 15 ou 25 images/s) ; pour « Enchaîner », celui de la durée de l'image de la Fin (100 ms :
    10 images/s, 70 ms : 15, 40 ms : 25 ; une autre durée : son taux arrondi au dixième, « 12,5 images/s »).
34. **Le bandeau trop large pour la place libre** s'étend sur la place du panneau des calques (jusqu'au bord de
    l'éditeur), centré sur la place libre tant qu'il y tient ; encore trop large (un texte qui évolue, le chat ouvert à
    côté), il passe compact comme à 360 px (l'amorti par sa courbe, le mode d'un texte dans « ▾ » : décision 41,
    « + ») ; compact, il tient dans le plus étroit des panneaux (360 px) : il ne passe jamais à la ligne. Le « ⋯ » d'un calque ne dépasse jamais la hauteur de
    l'éditeur : ses sections défilent sous son nom. Les menus flottants (le « ⋯ » de la frise, le menu d'une étape
    ◆) prennent aussi la largeur de leur contenu, bornée.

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
  préférence sur l'appareil, `lib/device.ts`), `design/` (ton du verre, `Breadcrumb`, icônes ; au tour 5 : `MenuSection`,
  `Segmented` dans un menu, `UnitInput`, la largeur d'un `Floating` ajusté).
- `tests/e2e` : des étapes `draw/` pour chaque geste nouveau ; les captures du kit.
- **Base IndexedDB** inchangée (version 2) : un projet v1 s'ouvre, migré, et s'enregistre en v2 à la sauvegarde
  suivante. Rien côté serveur ni protocole ; aucune dépendance nouvelle.
