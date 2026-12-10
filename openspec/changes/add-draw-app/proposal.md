## Why

L'application **Dessin** (`draw`) est au registre en « Bientôt » depuis les applications personnelles. L'utilisateur
l'a redéfinie le 2026-12-04 (tâche APPS-004) :

> « Dessin (type Paint) : outils standard, calques, éléments vectoriels, texte, dessin libre ; depuis la visionneuse,
> un crayon ouvre l'image en premier calque d'un nouveau projet. »

puis : « pas un Photoshop », **un Paint avec une meilleure gestion des calques et du vectoriel**, où **chaque élément
reste reprenable**, même un trait. Quatre recherches (moteur, animation, outils, intégration) et une maquette sur le
vrai panneau (Fabric.js 7.4, 28 scènes, `check.mjs` 35/35) ont suivi ; la maquette est **validée**, avec sept
corrections (2026-12-04) et trois retouches à faire dans le développement.

L'utilisateur demande aussi un code **propre, maintenable, évolutif** : l'éditeur doit pouvoir servir plus tard dans
une **activité** (un jeu de dessin aux fonctions limitées), et ouvrir une application avec une charge doit être **un
seul mécanisme**, pas trois façons faites à la main.

## What Changes

- **Dessin devient prête** : un accueil (« Page vide », « Partir d'une image », « Mes projets » x/10), le choix du
  format, de l'animation et du fond, puis l'éditeur.
- **Un éditeur où chaque élément est un calque** (10 au plus) : image, forme, vecteur, texte, **encre** (les traits du
  pinceau, chacun reprenable dedans), **animation** (une frise d'images), **zone floue**. « Mixer » fige plusieurs
  calques en un seul (vecteurs → un vecteur composé dont tous les points restent ; union, soustraction, intersection,
  exclusion ; dès qu'il y a des pixels → une image), sans rien déplacer.
- **Les outils** : Sélection (V), Points (A), Plume (P), Pinceau (B), Gomme en masque (E), Formes (U), Texte (T, dix
  polices libres embarquées, les manuscrites en tête) ; et, derrière « ⋯ » : Pot (G), Pipette (I), Toile et format
  (C), Flouter une zone (K), Main (H, Espace), Loupe (Z). Couleurs principale et secondaire comme Paint (X échange, D
  noir et blanc puis les couleurs d'avant), un nuancier, et au double-clic la couleur avancée (code, opacité, effets).
  Grille invisible ou visible, repères intelligents. 50 annulations. Une **Aide** (la fenêtre des règles des jeux de
  cartes) documente chaque outil ; plus aucune phrase d'explication dans l'interface.
- **L'habillage par-dessus le canevas**, fixé au panneau comme la visionneuse : outils au bord gauche (un rond
  d'accent qui **glisse** d'un outil à l'autre), calques contre le bord droit, une seule hauteur de contrôle (36 px),
  à 360 px et dans un panneau bas.
- **L'animation** : importer un GIF ou un WebP animé, ou **créer une animation depuis zéro** (choix « Animation » à la
  création) ; une frise unique par projet (lecture, plage d'une clé à l'autre, durées, pelure d'oignon, dupliquer,
  inverser…) ; un calque visible sur une plage, ou mixé dans des images.
- **Les sorties** : télécharger (PNG, WebP ; SVG si tout est vectoriel ; WebP animé ou GIF pour une animation),
  envoyer dans le chat, ajouter aux stickers ou aux emoji du salon. Ouverte depuis une autre application, **sa sortie
  passe en tête** : « Répondre à Léa avec ce dessin » (visionneuse), « Remplacer l'image du document » (Texte riche).
- **Les entrées** : le **crayon** de la visionneuse (l'image tournée comme elle l'était), « Modifier dans Dessin » sur
  une image du Texte riche, un fichier, coller, déposer ; un SVG devient des vecteurs.
- **Les projets restent sur l'appareil** (IndexedDB), 10 au plus, gardés 30 jours après leur dernière ouverture,
  même l'application fermée ; seul ce qu'on envoie part au serveur.
- **Applications personnelles** : un mécanisme typé pour **ouvrir une application avec une demande** (et une sortie
  de retour), auquel passent le Navigateur, Stickers et emoji, le Texte riche, Paquets de cartes et `/apps` ; un
  **entretien** des applications fermées déclaré au registre ; le **chat replié** quand une application qui demande
  de la place s'ouvre sur un panneau étroit.
- **Bibliothèque** : les icônes du Dessin, un sélecteur de couleur, un interrupteur, un indicateur qui glisse, une
  hauteur de contrôle d'habillage.
- **Rien ne change dans le protocole** : un WebP animé assemblé dans le panneau est déjà lu par le serveur (un test le
  prouve).

## Décisions de l'utilisateur

**Redéfinition (2026-12-04)**

1. **Usage** : un Paint, pas un Photoshop ; **chaque élément reste reprenable**, même un trait (un calque par
   élément) ; « **Mixer** » fige plusieurs éléments en un ; l'export est l'assemblage complet ; page vide avec zoom.
2. **Texte** : un outil dédié, plusieurs polices libres, ou écrire à la main.
3. **Vectoriel** : formes standard et formes à points reliés par des **courbes contrôlables** ; mixer des vectoriels
   donne un vectoriel complexe dont on voit les points, déplaçables un à un.
4. **Images** : import d'une image ou d'un **SVG** (une composition vectorielle) ; la **gomme** sur une image (fond
   coloré ou vide) ; **bloquer ou non la déformation** d'une image.
5. **Format** : forcé, ou **Libre** qui s'adapte à la création (2048 px au plus de côté, ratio gardé) ; formats
   Libre, Carré, 16:9, Sticker 320, Emoji 128, Atout, Dos. **Fond** : une couleur ou vide.
6. **Couleurs** : sélecteur simple (2D) ; **double-clic** : sélection avancée (hexa, opacité, effets : vitré, flou…) ;
   une **principale** et une **secondaire** : forme = intérieur principale, bordure secondaire ; texte = secondaire.
7. **Export** : que du vectoriel → image ou SVG ; un mélange → image. Télécharger (PNG ou WebP), chat, stickers,
   emoji ; ouverte depuis une autre application, **une sortie de plus, mise en avant**.
8. **Projets** : un accueil (reprendre, page vide, partir d'une image centrée au maximum sans déformation) ; **sur
   l'appareil**, **30 jours après la dernière ouverture**, même l'application fermée ; **10 projets** ; sur le serveur,
   seulement ce qui est envoyé ; images importées **précompressées**.
9. **Interface** : par-dessus le canevas, **fixe et adaptée à la fenêtre** ; Enregistrer et Fermer en haut à droite ;
   des boutons ronds en bas à droite comme la visionneuse ; calques à droite (renommer, mixer, pixelliser, débloquer
   le format…) ; zoom et **Espace** + glisser.
10. **Annuler / rétablir : 50 pas.** **Calques : 10 au plus** ; au-delà, un message demande de mixer.
11. **Stylet, pression, tactile** : non (plus tard). **Raccourcis** : oui, **seulement quand Dessin a le focus**.
12. **Entrées** : le **crayon** de la visionneuse (choix du canevas à l'arrivée, l'image au maximum sans perdre son
    ratio, **la rotation de la visionneuse gardée**) ; éléments tournables, **aides au placement** désactivables
    (grille invisible, visible, ou rien) ; pas de capture de la page ; **coller** une image l'ajoute.
13. **GIF** : importer un GIF, faire défiler ses images, **mixer** un calque dans une image ou une plage (d'une clé à
    l'autre), modifier le GIF ; animation prévue dès maintenant.
14. **Dessin à plusieurs** : non.

**Retours sur la maquette (2026-12-04)**

15. Outils sur la **bordure de gauche**, les calques collés à droite.
16. L'outil actif : un **rond** d'une couleur intégrée, avec une **transition** d'un outil à l'autre.
17. Noir et blanc (D) : recliquer **rend les couleurs d'avant**.
18. Les options d'un outil **en bas à gauche**, espacées des couleurs ; **aucun texte d'explication** dans
    l'interface : un bouton **Aide** à gauche de Fermer, la fenêtre des règles des jeux de cartes, une vraie
    documentation des outils.
19. « Mixer » ne fait **pas sauter** le résultat : les positions sont gardées.
20. Boutons ronds : icône **centrée**, même taille que les carrés ; le zoom à la taille des autres ronds.
21. Annuler / Rétablir **à la hauteur** d'Enregistrer.

**Maquette validée, trois retouches (2026-12-04)**

22. La barre des couleurs **plus fine**, à la largeur des boutons qu'elle porte.
23. La frise d'images avec **notre ascenseur** (`ScrollArea`).
24. Nouveau projet : **fond et format bien séparés**, et entre les deux un choix **« Animation »** qui active la frise
    dès le départ : un vrai outil de création (ajouter une image, reprendre l'image précédente, pelure d'oignon,
    durées…).
25. Un éditeur **réutilisable** par une future activité, aux fonctions limitées ; un code sans déclaration sur mesure.

**Premiers tests (2026-12-05)** — « pour une première version c'est très bon » ; à corriger :

26. **Contraste sur le verre** : le menu « Plus d'outils » (blanc sur blanc), le bouton « sélectionner un trait » du
    pinceau et la pelure d'oignon (fond blanc au lieu du bleu des outils actifs) ; corriger à la racine, une fois, et
    vérifier tous les sous-réglages, menus et panneaux.
27. **Enregistrement automatique**, accepté (« déjà explicite ») : plus de bouton « Enregistrer », l'état de la
    sauvegarde montré clairement.
28. **Formes** : les formes de base manquantes, le cœur d'abord, puis seulement les vraiment utiles, sans entasser.
29. **Curseurs** : cliquer sur la valeur pour la saisir.
30. **Pelure d'oignon** : un libellé français correct, et le même défaut de fond blanc.
31. **Couleur « Aucune »** (transparente), pour des formes sans fond, juste à gauche de la pipette dans le nuancier.
32. **Téléchargements** : le WebP animé n'était pas animé ; l'image courante aussi en WebP ; l'**APNG** en sortie de
    l'animation (MEDIA-002).
33. **Visionneuse** : le téléchargement d'un WebP animé doit garder l'animation (MEDIA-002, change `fix-apng`).
34. **Historique gardé avec le projet** : au moins les **10 dernières actions**, même après fermeture.
35. **Les manques mis de côté, faits maintenant** : Vitré et Grain, la limite de 40 Mo à l'import, le SVG importé avec
    ses textes et ses images, le GIF tramé, le liseré après « Restaurer » ; Maj+clic sur un calque prouvé en e2e.
36. Les autres « à confirmer » du premier rapport sont **validés** (« pour le reste c'est très bon »).

**Tests de la version fusionnée (2026-12-05, 2)** — à corriger tout de suite (les retours 4 à 7 : étude et maquette
d'abord, `.ai-docs/apps-004/round3/`) :

37. **Bouton lecture** de la frise : son icône centrée dans le rond (la cause dans `design/`, vérifiée pour tous les
    ronds et boutons d'icône de l'éditeur et de la visionneuse).
38. **Menus et popovers au-dessus de la frise** : en mode animation, le menu « Plus d'outils » ne passe plus dessous ;
    tout menu ou popover de l'habillage flotte au-dessus de l'habillage entier (ou se place dans la place libre), à
    360 px et en panneau bas aussi.
39. **Fenêtre de téléchargement** : seule la colonne des choix défile, dans son propre ascenseur ; l'aperçu (l'autre
    colonne) ne bouge jamais. À 360 px, où les colonnes s'empilent, l'aperçu se réduit et reste en haut, et les choix
    défilent dessous : leurs boutons restent à portée.
40. **Un SVG de plus de 10 calques n'est plus refusé** : à l'import il est **mixé en un seul calque** pour l'unifier
    (un vecteur composé quand c'est possible, selon les règles du mixage), et une courte note le dit.
41. **APNG** : une animation de plus de 1000 images (la limite du serveur) bloque le choix APNG, avec sa raison ; une
    seule constante, partagée avec le serveur.

**Test manuel (2026-12-10, l'utilisateur)** — dans la **liste des calques**, Ctrl + clic ajoute un calque à la
sélection (ou le retire), et **Maj + clic choisit tous les calques de la liste entre le dernier choisi et celui sur
lequel on clique**, bornes comprises (Ctrl + Maj : cette plage s'ajoute aux calques déjà choisis ; rien de choisi : le
calque seul). Avant, Maj et Ctrl faisaient la même chose. Sur la **planche**, Maj + clic en ajoute toujours un ; les
raccourcis, les calques verrouillés ou cachés et les limites du choix ne changent pas.

## Choix par défaut (à confirmer par l'utilisateur)

Les huit recommandations de la maquette, prises comme validées avec elle :

1. **10 projets** (et non 5) : 40 Mo par projet au plus.
2. **Libre suit le contenu** : 1024 × 768 (ou la taille de l'image) au départ, la planche s'agrandit quand le contenu
   dépasse, jusqu'à 2048 de côté ; l'export est recadré sur le contenu.
3. **La gomme est un masque, partout** (image, encre, forme, vecteur, texte) ; « Pixelliser » pour de vrais pixels.
4. **Les traits vont dans un calque « Encre »** (chacun y reste un objet) ; Maj + trait : un nouveau calque d'encre.
5. **Les opérations booléennes dès la V1** (paper.js chargé à la demande).
6. **Effets V1 : Ombre, Dégradé, Flou**, puis **Vitré et Grain** (décision 35, 2026-12-05).
7. **Le chat se replie** quand Dessin s'ouvre sur un panneau de moins de 900 px ; rouvert à la main, Dessin ne le
   replie plus.
8. **Les envois animés en WebP animé** ; le GIF seulement au téléchargement.

Et ceux de ce changement :

9. **Animation** : 800 px de côté, 150 images, 20 s, 40 mégapixels décodés en tout (20 sur un appareil modeste) ;
   durée d'une image de 20 ms à 10 s par pas de 10 ms ; 100 ms par défaut ; boucle sans fin. Un GIF plus gros est
   réduit à l'import (taille d'abord, le choix proposé). Une animation partie de zéro commence avec **une** image
   vide.
10. **Dans une image du calque animé**, un trait du pinceau ou de la gomme y est **tamponné** (Annuler le reprend ; il
    ne se reprend plus seul) ; pour un élément modifiable, un calque visible sur une plage.
11. ~~L'historique n'est pas gardé~~ : remplacé par la décision 34 (les 10 derniers pas gardés avec le projet).
12. **Notre propre sélecteur de couleur** (carré, teinte, opacité, code) plutôt que react-colorful (sa feuille de
    style injectée échappe aux jetons et aux règles de la bibliothèque).
13. **Le fond** : blanc, noir, crème, bleu clair, transparent, et « Autre… » (le sélecteur).
14. **Le pot** remplit l'intérieur de ce qu'il touche (forme, vecteur, texte, trait) ou le fond de la toile ; **pas de
    remplissage par zone dans une image** en V1.
15. **Un SVG téléchargé** garde ses textes en `<text>` avec la police utilisée embarquée ; un masque y devient un
    `<mask>`, l'ombre et le flou leurs filtres SVG ; une image, une animation ou une zone floue → pas de SVG.
16. **Les noms** : « Sans titre », numérotés (« Sans titre 2 ») ; depuis une image, le nom de son fichier ; depuis la
    visionneuse, « Image de Léa ».
17. **L'emoji** reçoit un nom proposé d'après le projet (`[a-z0-9_]`, 2 à 24, libre dans le salon), modifiable.
18. **Une seule demande en attente par application** : une nouvelle remplace l'ancienne ; elle est abandonnée si la
    confirmation de la 6e application est annulée.
19. **Le ménage des 30 jours** passe sur les projets de **tous les comptes** de l'appareil, quand les applications se
    chargent (ouverture du panneau, changement de compte), Dessin ouverte ou non.
20. **Un projet trop lourd** : un import ou un mixage qui ferait dépasser 40 Mo est refusé, avec un message ; rien
    n'est perdu.

Et ceux des retours du 2026-12-05 :

21. **Les formes ajoutées** : triangle (qui remplit sa boîte, le polygone étant régulier), cœur, bulle de bande
    dessinée ; rien d'autre (une croix, un nuage, un éclair… se dessinent à la plume ; le rectangle arrondi existe déjà
    par ses coins).
22. **« Aucune » en principale et en secondaire** : pas d'intérieur, pas de contour, les deux permis ; le pot avec
    « Aucune » vide l'intérieur ; le **pinceau et le texte** prennent alors l'autre couleur (le noir si les deux sont
    « Aucune »).
23. **Ctrl+S** enregistre tout de suite et le confirme par un Toast.
24. **L'historique gardé** : les 10 derniers pas d'annulation (pas les rétablissements), dans les 40 Mo du projet ; au
    besoin, les plus vieux tombent plutôt que de refuser un enregistrement.
25. **Le GIF tramé par défaut** (Floyd–Steinberg ; un interrupteur « Tramage » l'enlève) : les aplats aux couleurs
    exactes de la palette restent nets, les dégradés et les photos perdent leurs bandes.
26. **L'APNG** est un téléchargement seulement : un envoi part toujours en WebP animé (le serveur ne garde que du WebP).
27. **Vitré** floute ce qui est sous le calque, dans sa forme, teinté de sa couleur ; **Grain** est un bruit fixe (le
    même à chaque rendu) ; ce sont deux effets de pixels : ils grisent le SVG (avec leur raison), et Mixer les cuit.
28. **Un texte de SVG importé** prend la police du Dessin de sa famille quand la sienne n'y est pas.


## Hors périmètre / plus tard

- Paquets de cartes : « Utiliser comme atout / comme dos » depuis l'export.
- Stylet, pression, tactile (gestes à deux doigts).
- Vectoriser le texte (opentype.js), un texte le long d'un chemin.
- D'autres textures que le Grain ; une palette par image et un GIF optimisé (le tramage est fait, décision 35).
- Coller un SVG copié d'un autre logiciel.
- Un historique visible (la liste des 50 pas) ; Rétablir après réouverture.
- Des modèles de départ (carte d'anniversaire, emoji, sticker avec contour).
- Animation : réordonner les images en les glissant, mouvement entre deux clés, import d'une vidéo.
- Dessin à plusieurs : non, comme le Texte riche.

## Impact

- Specs : `draw-app` (nouvelle) ; `personal-apps` (registre, API d'ouverture, entretien, chat replié) ;
  `chat-activity` (le crayon de la visionneuse) ; `richtext-app` (« Modifier dans Dessin ») ; `ui-library` (cinq
  pièces) ; `media-storage` (le WebP animé assemblé dans le panneau, sans changement du serveur).
- **Nouveau paquet** `packages/draw` (`@slopesque/draw`) : le modèle pur du dessin (schéma v1 zod, opérations,
  historique, géométrie, couleurs, encre, mixage, frise, multiplexeur WebP animé, SVG, profil d'éditeur) ; dépend de
  `@slopesque/shared`, zod, perfect-freehand.
- `apps/web` : `features/draw/editor/` (l'éditeur réutilisable, Fabric isolé dans `editor/fabric/`, polices),
  `features/draw/app/` (l'application), `features/apps/open.ts` (et la migration du Navigateur, de Stickers et emoji,
  du Texte riche, de Paquets de cartes, de `/apps`), `lib/idb.ts`, la visionneuse, le Texte riche, `design/` ;
  `scripts/check-source.mjs` (frontières de l'éditeur).
- `apps/server` : un test seulement (sharp relit notre WebP animé). `apps/extension` : rien (les polices et le worker
  sont des fichiers du paquet ; la CSP `script-src 'self'` est respectée : ni WASM, ni worker `blob:`).
- `tests/e2e` : une septième suite, `draw`.
- **Dépendances** (licences admises) : `fabric` 7.4 épinglé (MIT), `perfect-freehand` (MIT), `paper` (`paper-core`,
  MIT, à la demande), `dompurify` (Apache-2.0, au choix de sa double licence, à la demande), `gifenc` (MIT, dans un
  worker). Pas d'`idb` (ISC, hors liste) ni de react-colorful. Dix polices libres (≈ 369 Ko, woff2 latin ; OFL-1.1,
  Apache-2.0 pour Permanent Marker) avec leur licence. `pnpm-workspace.yaml` : `canvas` et `jsdom`, dépendances
  facultatives de Fabric, ignorées.
- **Poids** : le morceau `draw` ≈ 110 à 140 Ko gz (Fabric 91, perfect-freehand 2, notre code), chargé à la première
  ouverture ; les polices ≈ 369 Ko avec lui ; à la demande : paper-core 110 Ko gz (booléens, simplification),
  DOMPurify 12,5 Ko gz (SVG), gifenc 4 Ko gz (GIF). Rien au démarrage du panneau.
