## Why

Rémi veut une application de **création de petits livres illustrés** (tâche APPS-011, « Ma Petite Histoire », MPH) :
composer chaque page avec les outils du Dessin, écrire avec le Texte riche, entendre des ambiances et des bruitages, voir
le livre en **3D réaliste** (pages souples qui se plient là où on les prend, couverture brillante), puis le
**télécharger** (un fichier HTML autonome hors ligne, un EPUB, un PDF, le projet `.mph`) ou le **publier 30 jours** à une
adresse publique. La spec a d'abord été écrite pour une application indépendante (v0.1 à v0.5, lots de questions 1 à 4,
2026-12-13) ; le 2026-12-14, Rémi décide de l'**intégrer à Slopesque comme une application du mode applications**,
« le but est de réutiliser tous les blocs existants, notamment de design, pour conserver un projet propre, moderne et
maintenable » ; une version indépendante pourra venir plus tard.

La spec détaillée fait référence pour le développement : `.ai-docs/apps-011/SPEC.md` **v1.0** (hors du dépôt, non
versionnée ; ses identifiants `F-`, `T-`, `D-`, `R-` sont cités en dernière ligne de chaque exigence de ce changement),
avec les réponses du lot 5 (`.ai-docs/apps-011/QUESTIONS-5.md`), celles du lot 6 et les retours de test de Rémi
(`.ai-docs/apps-011/QUESTIONS-6.md`, « Réponses » ; design §18), le second retour de Rémi et le lot 7 (round r2,
design §19, `.ai-docs/apps-011/QUESTIONS-7.md` ; ses réponses : round r2b, design §19b), ses essais des rounds r3 et r4
(design §19c et §19d ; le lot 8 : `.ai-docs/apps-011/QUESTIONS-8.md`), les études du code (`.ai-docs/apps-011/research/`), les
maquettes validées et figées (`.ai-docs/apps-011/mockups/`) et les scénarios de test (`.ai-docs/apps-011/TESTS.md`).
**Ce changement fait foi** : une décision nouvelle passe d'abord par lui (règle 1), la spec suit.

## Décisions de l'utilisateur

**Lots 1 à 4** (2026-12-13, `.ai-docs/ma-petite-histoire-docs-v0.5/QUESTIONS*.md`), qui restent :

1. Trois formats aux tailles standard des albums jeunesse : carré 21,6 cm, portrait 20,3 × 25,4 cm, paysage
   25,4 × 20,3 cm ; format figé, « Dupliquer vers un autre format » (positions en proportion, tailles gardées).
2. Profil de marges choisi à la création, modifiable : « Écran » (5 / 8 mm, défaut) ou « Impression » (10 / 13 mm) ;
   fond perdu de 3 mm ; contrôle d'impression **informatif**, jamais bloquant.
3. Couvertures sur un carton plus grand que les pages, avec rabats et charnière ; tranche au titre ; gardes générées.
4. Sorties : un HTML unique qui marche hors ligne par double-clic ; **EPUB** à mise en page fixe ; **PDF** écran et
   imprimeur (fond perdu, couverture séparée). Pas d'exécutable, pas de page d'index des livres publiés.
5. Gros livres : pas de maximum de pages, chargement progressif, une page par fichier.
6. Sons **attachés aux pages** : au plus une ambiance et un bruitage par page ; l'ambiance court jusqu'au prochain son
   d'ambiance, en **fondu enchaîné** ; repère **« Silence »** ; bruitages par-dessus l'ambiance (atténuée), **file de 3
   au plus** qui garde les plus récents ; déclenchés à **50 % du tournage** en paysage (la page de droite l'emporte), au
   focus de la page en portrait ; le retour arrière rejoue ; bruit de page intégré ; un seul volume ; sons sur le livre
   fermé ; un bouton lecture dans l'EPUB.
7. Courbure des pages écrite maison (référence en TypeScript, copie GLSL, test d'équivalence) ; une bibliothèque
   seulement si elle est libre, légère, simple et réduit vraiment le travail (rediscuté à la porte G1).
8. Suppression définitive (pas de corbeille) ; versions d'un livre ; Lab pour régler le rendu.

**Décisions du 2026-12-14** (fiche APPS-011, « Besoin ») :

9. MPH est **une application du mode applications**, « et non comme un projet sur le monorepo » : ni studio autonome, ni
   serveur local, ni `pnpm lab`, ni Lab dans une release pour cette version ; le modèle reste dans un paquet pur, pour
   qu'une version indépendante reste possible plus tard (sans être conçue ici).
10. L'interface reprend le projet défini en **réutilisant le Dessin et le Texte riche**, l'éditeur du Texte riche
    « activable lorsqu'on travaille sur un calque de texte : mode texte riche » ; tous les blocs existants, de design
    d'abord.
11. Le **menu** de la spec est gardé ; le **nom d'auteur** se règle dans les paramètres de l'application, « sans utiliser
    celui du compte » ; **télécharger son projet non compilé** (`.mph`) pour le partager est gardé.
12. « On conserve évidemment les usages du son » : tous, branchés sur le son de Slopesque.
13. Publication : les livres sont **hébergés par le serveur de Slopesque pour 30 jours** (« pour contrôler le poids »),
    sur un **domaine à part**, `<domaine des livres>/<nom>/` ; toujours téléchargeables en version indépendante ou en
    livre numérique. Le domaine vient de la configuration (`BOOKS_PUBLIC_URL`), **jamais écrit dans le dépôt**.
14. Stockage : « voir si on peut travailler sur un fichier dans un dossier pour avoir plus de stockage et un peu plus
    persistant » — étudié : le dossier vivant est impossible depuis le panneau (essayé dans Chrome et Firefox) ; la place
    et la persistance viennent du stockage interne illimité et des sauvegardes `.mph` (Q5-15, Q5-16).
15. Tout ce que change la vie dans Slopesque (langue, comptes, application personnelle, panneau de 360 px et parfois
    bas, 3D dans un panneau, CI) est traité ; **aucune réduction de périmètre** sans le demander.

**Lot 5** (`QUESTIONS-5.md`, réponses de Rémi du 2026-12-14) :

16. Q5-01 A — l'atelier en français ; le lecteur du livre dans la **langue du livre** (français ou anglais). « Une
    adaptation » : l'atelier en anglais pourra venir si Slopesque devient multilingue.
17. Q5-02 **B** — l'atelier **s'adapte au panneau** (360 à 1280 px, panneau bas) avec « Plein écran » ; **pas d'onglet**
    (« l'onglet est bloqué exprès pour forcer l'extension » ; une application Tauri viendra après MPH). Le panneau reste
    redimensionnable.
18. Q5-03 A (propriétés en tiroir dans un panneau moyen), Q5-04 A (le thème de Slopesque, la page sur son vrai fond),
    Q5-05 A (`Ctrl+Entrée` partout, `Tab` seulement le focus sur la page, et le bouton « Voir le livre »), Q5-06 A
    (« Copier le lien » et « Envoyer dans le chat », l'aperçu de lien montre la couverture), Q5-07 A (QR code du lien).
19. Q5-08 A — **une seule sorte de page** ; « Page texte » est un modèle. Rémi : le texte riche s'ouvre **avec la méthode
    des compositions** (on entre dans un niveau, fil, « Terminé ») ; dans ce niveau **l'interface du Texte riche remplace
    celle du Dessin** ; revenu au niveau au-dessus, on pose les éléments du Dessin **par-dessus** le calque riche.
20. Q5-09 A — tous les outils du Dessin sauf « Toile et format » et l'animation.
21. Q5-10 **A** — **10 calques par page**, comme Dessin (le « Mixer » regroupe, donc autant qu'on veut).
22. Q5-11 A, renforcé — **aucune animation dans les livres, et rien de préparé pour** : « ce n'est pas logique ni
    prévu ».
23. Q5-12 A, précisé — la barre du mode texte riche est **rangée comme dans l'application Texte riche**, **sans outil en
    double** : pas d'Annuler / Rétablir du texte dans la barre ; ceux de la page agissent sur le texte en mode texte
    riche et sur les calques au niveau de la page.
24. Q5-13 A + — import de polices gardé et les 6 polices pour enfants ajoutées, **aussi dans le Texte riche**.
25. Q5-14 B — pas de mode texte riche dans l'application Dessin en v1 (« à voir avec l'usage »).
26. Q5-15 A — ni limite de nombre ni de durée, rappel de sauvegarde après 30 jours ; des limites plus larges pour les
    données locales en général : une tâche future (Tauri). Q5-16 A — stockage interne + sauvegardes `.mph` (à la main et
    automatiques dans Téléchargements). Q5-17 A — par serveur et par compte, comme Dessin ; un stockage par appareil plus
    tard, pour toutes les applications ensemble.
27. Q5-18 A et Q5-19 A — licences permissives admises (MIT, Apache-2.0, BSD, ISC, Zlib, OFL pour les polices),
    réciprocité refusée **sauf** l'encodeur MP3 (LAME en WebAssembly), isolé dans son fichier avec sa licence ; sons en
    **MP3** ; `'wasm-unsafe-eval'` dans la CSP.
28. Q5-20 A + — l'aperçu dans le lecteur de l'en-tête, au volume général ; dans le lecteur du livre (publié, téléchargé,
    aperçu), **survoler l'icône du son ouvre la jauge de volume, un clic coupe / rétablit**, comme le son de Slopesque.
29. Q5-21 A (publie tout compte membre d'au moins un salon), Q5-22 A (republier ou « Prolonger » remet 30 jours, sans
    limite ; le livre garde son adresse).
30. Q5-23 **C** — **l'auteur choisit le nom de l'adresse** (`<domaine des livres>/<nom>/`), premier arrivé **parmi les
    publications en ligne** ; **moins de 4 caractères refusés** avec un avertissement (pour qu'on ne réserve pas les noms
    courts) ; un nom se libère à l'expiration ; republier un livre dont le nom a été pris entre-temps demande un nouveau
    nom ; « Prolonger » garde le nom. Le domaine n'est jamais choisi par l'utilisateur.
31. Q5-24 A — 60 Mo par livre, 5 livres en ligne par compte (confirmé par Rémi le 2026-12-14).
32. Q5-25 **C** — **pas de lien « Signaler » en v1** ; l'admin retire un livre sur demande (`books:delete`) (confirmé par Rémi le
    2026-12-14).
33. Q5-26 A — une page de développement `?book-lab` dans `pnpm dev`, absente de l'extension.
34. Q5-27 **B** — les pièces de `design/` qui manquent (sélecteur de nombre, menu contextuel, cadre plein panneau, champ
    de recherche…) sont construites **au premier jalon de MPH**, dans `design/` avec les règles de la bibliothèque ;
    **MPH passe avant ARCH-005**, qui vient après et nettoie aussi MPH.
35. Q5-28 A — **un seul changement `add-book-app`**, jalons M0 à M7, porte G1 ; MPH en « Bientôt » jusqu'à M7.
36. Les maquettes v1 sont **validées et figées** ; là où elles diffèrent des réponses ci-dessus, la spec l'emporte (onglet,
    « 3/20 », Annuler du texte, adresse au hasard, « Signaler », jauge du son : SPEC §0.5).
37. Des **tests** une fois les interfaces construites, pour trouver ce que les maquettes ne montrent pas (états
    intermédiaires, toutes les tailles du panneau de l'extension).
38. **Développement sur la branche `feat/book-app`**, dans son propre worktree : **rien n'est fusionné dans `main`** avant
    que l'application soit complète, vérifiée et **validée par Rémi** (tests manuels et revue complète de l'interface).
    `main` est fusionnée vers la branche, jamais l'inverse avant cette validation.

**Lot 6 et retours de test** (`QUESTIONS-6.md`, « Réponses » : Rémi a essayé `feat/book-app` à `ba7e6ce9`, le
2026-12-16 ; ses mots font foi, le round r1 de `tasks.md` §8 les applique, `R1-01` à `R1-18`) :

39. Q6-01 **B**, sans le fond de groupe — le bouton de la page (« Page 3 ▾ ») perd son cadre et son fond ; l'éditeur
    garde ce bouton et son menu sous 480 px quand l'hôte lui donne un menu de titre ; le menu de la page défile jusqu'à
    sa fin à toute hauteur du panneau (R1-01).
40. Q6-02 **A** — les images du texte gardent leur taille ; seul le texte rétrécit (confirmé).
41. Q6-03 **B** — au doigt, appui long puis glisser déplace une page dans la bande ; le menu de la page ne s'ouvre plus
    par l'appui long, seulement par son « ⋯ » (R1-11).
42. Q6-04 **B** — les changements de l'onglet Sons entrent dans l'historique de la structure : `Ctrl+Z` les défait,
    `Ctrl+Maj+Z` (ou `Ctrl+Y`) les refait (R1-12).
43. Q6-05 **C** — l'animation d'accueil attend le moteur jusqu'à 2 s avant d'y renoncer (« visiblement c'est déjà
    fonctionnel », à prouver par un test : R1-13).
44. Q6-06 **A** (« déjà propre et fonctionnel ») — le livre fermé suit le doigt ; en plus, quand une rotation montre la
    tranche, la couverture ou la quatrième, le livre finit son mouvement exactement sur cette face (seuil de proximité
    choisi par le développement et dit ici) pour tourner la page sans clic de plus (R1-17).
45. Q6-07 et Q6-08 — couverts par les retours sur le tournage et le post-process (R1-14, R1-15) ; les préréglages
    (brillance comprise) se règlent **avec Rémi après ce round**, dans `?book-lab`.
46. Q6-09 **A**, Q6-10 **A**, Q6-11 **A** (notre moteur de tournage) — rien ne change.
47. Q6-12 **C** — un test vérifie un **ΔE2000 moyen ≤ 6** sur la page aux couleurs connues (R1-18).
48. **Atelier** : le seul « Voir le livre » est celui de la barre du livre (R1-02) ; le **bouton de ton** (sombre ou
    givré) du Dessin revient dans l'atelier, et le mode texte riche montre toujours le même ton que le Dessin, dans les
    deux sens — l'interface du canevas (dessin, texte riche), pas la barre du livre (R1-03) ; changer de page ne décale
    jamais l'interface dans le panneau, ni la zone du canevas (dessin et frise) que Rémi voyait glisser (R1-04, un
    bogue) ; « Faire de cette page une page texte » ajoute la zone de texte
    **sans retirer les calques** (R1-05) ; le fond des boutons « ‹ » « › » au survol épouse leur pastille ronde (R1-06) ;
    l'icône des Paramètres ne ressemble plus à un bouton de thème (R1-10).
49. **Texte riche** : son menu « ⋯ » (« Plus d'outils ») défile jusqu'au bout ; un réglage n'y est plus une liste
    entassée : « Taille » ouvre un **sous-menu**, la valeur actuelle en tête, modifiable directement (une valeur précise),
    au-dessus des tailles recommandées (la liste actuelle, qui défile) ; les autres réglages du menu suivent la même
    forme (R1-07).
50. **Dessin dans MPH** : un outil **Insérer** (image, sticker, émoji) — un sticker ou un émoji au centre, en calque
    redimensionnable ; une image au centre, ses proportions gardées, qui couvre la zone disponible du canevas ; par les
    sélecteurs existants de l'application (R1-08) ; l'**image de fond** reçoit la correction en un bouton qu'ont les
    calques image, par le même code (R1-09).
51. **Rendu 3D** : un post-process **plus simple** — ni halo de lumière sur les pages vues de face ni couleurs claires
    écrasées, des ombres naturelles, du vivant sans détail qui distrait, sans lisser au point de perdre le réalisme ; le
    livre ouvert reste net, sans grain (R1-14). Le **tournage** est lissé (aucun saut près du point de prise, jamais un
    pli anguleux), avec une **zone morte** (la page ne bouge qu'au-delà d'une distance du point de prise, et seulement
    vers le côté où elle tourne : tirer vers l'extérieur ne plie rien), et la page ne se prend que dans sa **moitié
    extérieure** (R1-15). Les **faces intérieures des couvertures** ne sont jamais cachées pendant un tournage (ni saut
    de couleur ni image rechargée, R1-16).

**Round r2** (second retour de Rémi, le 2026-12-16 au soir, sur les captures du round r1 ; ses mots :
`.ai-docs/apps-011/work/round-r2/remi-2026-12-16.txt` ; le round r2 de `tasks.md` §9 les applique, `R2-01` à `R2-04` ;
design §19) :

52. **Le bouton de la page en panneau étroit** (R2-01) : à droite de la barre d'outils, Rémi le valide « mais uniquement
    lorsqu'il n'y a pas la hauteur disponible » ; quand la hauteur le permet, il reste **au-dessus de la barre
    d'outils**, comme en grand format. La hauteur décide, pas la largeur seule.
53. **Le contraste des tons** (R2-02) : « en page light, attention à bien mettre le contenu en sombre pour le texte et
    les icônes […] et inversement pour le thème sombre » : dans le ton **givré**, le texte et les icônes de toutes les
    surfaces de l'éditeur sont sombres ; dans le ton **sombre**, clairs — quel que soit le thème de Slopesque, menus et
    sélecteurs ouverts compris, par les jetons du ton.
54. **Le ton dans le Texte riche** (R2-03) : « le thème comme tu l'as fait dans dessin et mph peut être rajouté à
    l'identique dans rich text pour profiter des développements déjà faits » : l'application Texte riche reçoit le
    **même bouton de ton**, la même pièce et la même préférence de l'appareil que le Dessin et MPH ; Propositions, qui
    monte le même éditeur, aussi (Q7-05 A, confirmé par Rémi).
55. **La reliure** (R2-04, nouveau) : chaque livre est **relié** (la couverture cartonnée d'aujourd'hui, par défaut) ou
    **non relié** (« même la couverture est souple, comme un magasin ou un journal ») : pas de couverture dure, donc ni
    débord du carton, ni effet rigide, ni tranche ; la couverture et la quatrième se plient comme les pages ; leur
    **finition** se choisit : texture d'**impression** ou **papier**. « Pour le reste c'est normalement similaire sauf
    oubli de ma part que tu vas repérer » : l'inventaire de tout ce que la reliure touche est le design §19 ; les vrais
    choix sont le lot 7 (`QUESTIONS-7.md`, Q7-01 à Q7-05, l'option ⭐ appliquée en attendant), avec les confirmations
    du round r1 qui restaient (Q7-06 à Q7-15).

**Lot 7 et round r2b** (réponses de Rémi du 2026-12-16 au soir, ses mots dans `QUESTIONS-7.md`, « Réponses » ; le
round r2b de `tasks.md` §10 les applique, `R2B-01` à `R2B-06` ; design §19b ; les valeurs d'impression et leurs
sources : `.ai-docs/apps-011/work/round-r2/dos-carre-colle.md`) :

56. Q7-01 **A, nuancé** (R2B-01) — l'intérieur d'une couverture souple « c'est bien une garde mais la couverture ne
    déborde pas sur ce dernier » : une **garde** (auto, une couleur ou une image, comme celles d'un livre relié) qui
    couvre **tout le dos de la feuille de couverture, bord à bord**, sans rabat ni liseré de l'extérieur ; pour toute
    reliure souple (agrafée et dos carré collé) : modèle, PDF couverture (imprimée au dos de la feuille), livre 3D.
57. Q7-02 **B** (R2B-02) — une **troisième reliure, « Dos carré collé »** : une couverture souple (ni carton ni débord,
    elle se plie comme les pages, finition « Impression » ou « Papier ») **avec un dos plat collé**. Sa largeur suit le
    nombre de pages intérieures × l'épaisseur du papier, plus la couverture, comme les imprimeurs la calculent ; du
    contenu (titre, auteur) ne s'y écrit qu'**au-delà d'une largeur minimale**, en dessous le dos reste uni (la couleur
    de la couverture) et l'éditeur de la couverture dit pourquoi. Les valeurs viennent des usages des imprimeurs
    (KDP, Lulu, IngramSpark, EPFL, Flyeralarm, BoD) : **0,06 mm par page + 0,6 mm** de couverture, **32 pages** au
    moins (alerte du contrôle d'impression en dessous), **texte au dos à partir de 5 mm** (≈ 74 pages), 1,5 mm de marge
    de chaque côté du texte. Le livre agrafé trop épais (plus de 64 pages) renvoie vers elle.
58. Q7-03 **B** (R2B-03) — deux **agrafes métalliques** au pli du livre agrafé, visibles au milieu du livre ouvert et sur
    le dos du livre fermé, « pour ajouter simplement un côté réaliste ».
59. Q7-04 **A, nuancé** (R2B-04) — le « multiple de 4 » n'est un conseil que **pour imprimer** : il vit dans le chemin
    d'impression (le rapport avant le PDF imprimeur et le PDF couverture), ignorable, jamais bloquant, et **ne dérange
    jamais l'édition** : ni pastille, ni bandeau, ni ligne dans Propriétés › Livre, ni pas de 4 dans « Nouveau livre ».
    Même règle pour l'alerte du dos carré collé trop mince (moins de 32 pages).
60. Q7-05 **A**, Q7-06 **A**, Q7-08 **A**, Q7-10 **A**, Q7-11 **A**, Q7-14 **A**, Q7-15 **A** — confirmés tels que le code
    les fait (le bouton de ton dans Propositions ; le ton partagé de l'appareil ; « Taille » et « Interligne » en
    sous-menus ; la correction du fond ; le « ⋯ » d'une page ; la prise de la page ; le recentrage à 25°). Q7-12 **A** :
    tout s'annule dans les sons (Rémi n'a pas encore essayé le son : il reste dans ses essais). Q7-13 **A** : la lumière
    simplifiée gardée, l'affinage plus tard dans `?book-lab` avec les préréglages.
61. Q7-07 **B** (R2B-05) — « En faire une page de texte » pose la zone de texte principale **sous les calques
    existants** (le dessin reste par-dessus le texte), juste au-dessus du fond.
62. Q7-09 **A + ajout** (R2B-06) — l'outil **Insérer** (image, sticker, émoji) arrive aussi dans l'application
    **Dessin**, « avec le même fonctionnement » : **un seul outil**, offert par le profil de l'éditeur, ce que l'hôte
    fournit (sélecteurs, envoi d'image) passant par le profil ou une prop.

**Round r3** (essai de Rémi sur `94d94716`, le 2026-12-17 ; ses mots : `.ai-docs/apps-011/work/round-r3/remi-2026-12-17.txt`,
ses réponses aux « à confirmer » du round r2b : fin de `.ai-docs/apps-011/work/CONFIRM.md` ; le round r3 de `tasks.md`
§11 les applique, `R3-01` à `R3-13` ; design §19c) :

63. **Pas de bande vide en panneau étroit et bas** (R3-01) : quand « Page N ▾ » passe à droite de la barre d'outils, «
    on a juste un espace au-dessus inutilisé » : la barre d'outils **prend la hauteur** que le bouton libère ; si ce
    n'est pas possible « sans casser la structure du canevas », le bouton **reste au-dessus** de la barre. Jamais de
    vide.
64. **L'alignement vertical rejoint l'horizontal** (R3-02) : « on va déplacer ce choix dans la partie des outils
    lorsqu'on choisit d'éditer un texte (là où est toujours présent l'alignement horizontal) et le présenter de la même
    manière » : dans les outils d'écriture, les deux alignements côte à côte, de la même famille de contrôle ; la barre
    du calque `rich` choisi ne porte plus le seul alignement vertical.
65. **Une taille de police standard** (R3-03) : « la taille est bien une taille de police standard partagée entre
    richtext et dessin » : une seule unité, le **point** (celle de « Taille du texte » du Texte riche), une seule échelle
    dans l'outil Texte du Dessin, le Texte riche et les pages de MPH ; une taille N rend la même hauteur de lettre dans
    les deux éditeurs.
66. **L'outil Texte trace aussi une zone** (R3-04) : un **clic** pose un texte comme aujourd'hui ; un **cliquer-glisser**
    trace un rectangle qui devient une **zone de texte**, comme la boîte d'un texte converti en riche : la zone ne change
    pas la taille du texte, le texte se replie, et une fois la zone pleine à la taille choisie il **rétrécit, avec
    l'alerte**. Un seul outil, dans le Dessin et dans MPH.
67. **L'alerte de l'ajustement lisible, et acceptable** (R3-05) : sous un texte court, la note n'est plus tenue à la
    largeur du calque (« elle devrait prendre plus de largeur afin d'être bien plus lisible ») ; un bouton **accepte la
    taille réduite** : la taille demandée devient explicitement la taille ajustée (un pas d'annulation) et la note
    disparaît.
68. **« Vérifier » depuis la page** (R3-06) : le « ⋯ » d'une page qui a des alertes offre **« Vérifier »**, qui ouvre
    les propriétés sur un onglet dédié, **« Impression »** (« qui peut rester impression car c'est assez clair »), où les
    alertes en cours se filtrent par **la page** ou **le livre**.
69. **« Contrôler » / « Contrôlé »** (R3-07) : sur chaque alerte, en plus de sa correction, un choix qui la marque
    **contrôlée** — cette alerte, pas son type — : elle reste dans la liste de l'onglet Impression, marquée « Contrôlé »
    d'une teinte légère, mais **la page ne la signale plus** (« afin qu'un warning non contournable par choix ne bloque
    pas le livre avec un message constant ») ; un nouveau clic l'annule. Gardé avec le livre ; une alerte dont le défaut
    change revient.
70. **La tranche agrafée suit la couverture** (R3-08) : le pli du livre agrafé fermé est rendu blanc avec un **halo
    gris** autour des agrafes, quelle que soit la couverture (aussi avec l'exemple du Lab) ; il **suit la couverture**
    (la feuille de couverture s'enroule autour du pli), les agrafes posées dessus, sans halo : l'entrée R2B-ENGINE « le
    pli reste le bord du papier » est revue. Les agrafes du livre ouvert sont bonnes.
71. **La gouttière tenue en dos carré collé** (R3-09) : après un tournage complet, pendant moins d'une seconde, le centre
    entre les deux pages manque et le fond se voit ; corrigé « sans perdre ce bel effet de rotation, en accrochant bien
    les pages au centre ».
72. **Une fin de tournage souple et propre** (R3-10) : la fin du tournage ne **saute** plus pendant que le centre de la
    page revient ; le pli ne fait jamais passer la partie intérieure de la page **sous la page du dessous** ; une pose
    plus douce qui finit nette « sans être forcément lente », avec des **contrôles mesurables** (aucune image avec un
    trou à la gouttière, aucune interpénétration).
73. **Le domaine des livres en service** (R3-11) : le DNS du domaine des livres est créé (il pointe sur la même
    machine) ; **tout lien public d'un livre** est bâti sur `BOOKS_PUBLIC_URL`, jamais sur `PUBLIC_URL` ; le
    déploiement (`pnpm deploy:prod --books`) est prêt, lancé après la fusion. Le domaine n'est écrit nulle part dans le
    dépôt.
74. **L'accueil du domaine des livres est un livre** (R3-12, nouveau) : « taper l'URL seule ne doit pas présenter la
    page de téléchargement de Slopesque mais une page simple de présentation de l'outil Ma Petite Histoire, présentée
    sous forme d'un livre évidemment » : `/` sur l'hôte des livres ouvre un **livre de présentation**, un petit album
    pour enfants qui dit le concept et ce que l'outil permet, lu dans le même lecteur 3D, **sans citer Slopesque** ;
    rien de ce que sert l'hôte des livres ne porte le nom, la marque ou un lien de Slopesque.
75. **Le clic près du bas du panneau** (R3-13) : Rémi n'a pas reproduit le clic vers y ≈ 680 dans un panneau de 780 ×
    720 qui n'atteignait pas l'application dans l'e2e de R2B-BIND : « tu pourras retester pour confirmer s'il n'y a pas
    un problème réel » ; retesté au vrai pointeur, corrigé s'il est réel.
76. **Réponses aux « à confirmer » du round r2b** : les libellés « Non relié (agrafé) » et « Dos carré collé »
    **validés** ; le dos carré collé sous 32 pages : une alerte du rapport d'impression (« je n'en vois pas de souci
    que d'ajouter un warning dans la partie impression »), contrôlable comme les autres (R3-07) ; le champ « Papier (mm
    par page) » du PDF couverture **validé** (une valeur par défaut, 0,06) ; « Insérer » avec « Image » seule dans
    `?draw-lab` **validé** ; les agrafes : R3-08 ; le clic en bas du panneau : R3-13.

**Round r4** (essai de Rémi sur `307056c6`, le 2026-12-17 au soir, « on devrait être proche d'un rendu validable pour la
V1 » ; ses mots : `.ai-docs/apps-011/work/round-r4/remi-2026-12-17.txt` ; le round r4 de `tasks.md` §12 les applique,
`R4-01` à `R4-08` ; design §19d ; les vrais choix qu'il ouvre : `.ai-docs/apps-011/QUESTIONS-8.md`, l'option ⭐
appliquée en attendant ses réponses) :

77. **Les agrafes toujours là** (R4-01) : au centre du livre agrafé ouvert, elles « produisent un effet d'apparition
    puisqu'elles sont ajoutées une fois la page passée » et disparaissent « dès qu'on tient une page » : elles sont
    **posées d'avance** et restent dans la scène avant, pendant et après un tournage ; seul ce qui les couvre vraiment
    les cache, sans bascule visible.
78. **La garde gardée** (R4-02) : la garde derrière la couverture est là quand la couverture tourne, mais « si on tourne
    une page par-dessus, alors elle est déchargée », et elle se recharge au retour : elle reste chargée (le principe du
    round r1 pour les plats, R1-16), et **toute texture qu'on revoit** (couvertures, gardes, tranche, la planche d'où l'on
    vient) revient sans chargement visible, dans le budget de mémoire, son coût dit.
79. **Aucune bande à la gouttière** (R4-03) : « en qualité low les pages semblent se baver dessus, ce qui fait apparaître
    des bandes blanches sur la partie intérieure des pages, comme si celle inférieure dépassait » ; « en low et medium on
    a ces traces », « sans casser le rendu medium qui est très propre et correspond au rendu attendu » : aucune bande, à
    **aucun** niveau de qualité, le rendu du niveau propre inchangé (mesuré) ; le réglage de qualité est expliqué
    (« je ne sais pas comment fonctionne ce paramètre et comment on va s'en servir ») : design §19d ; Q8-04.
80. **Le curseur dans la couleur du texte** (R4-04) : le curseur clignotant du texte riche, « dans un gris très clair »,
    prend la **couleur du texte** là où il se trouve.
81. **Le bouton de couleur montre la couleur** (R4-05) : l'icône « Couleur du texte » de la barre du Texte riche
    « devrait montrer la couleur du texte en tant qu'icône pour être bien clair de ce qu'il est ».
82. **La fenêtre des couleurs sur la surface du thème** (R4-06) : « son panneau n'a pas de couleur de fond basée sur le
    thème, ce qui le rend difficile à lire » : elle prend la surface des menus de la barre (le ton de verre, ou le thème),
    par les pièces de `design/`.
83. **Écouter avant d'importer** (R4-07) : « un petit player sur la modal afin de pouvoir écouter le son importé pour
    être sûr que c'est le bon, au-dessus de la partie nom et en dessous du nom du fichier ».
84. **Le bruit de page du livre** (R4-08) : « la possibilité de changer le bruitage de changement de page tout en
    gardant le choix du par défaut qui est intégré pour tous les livres qui le souhaitent » : le bruit de page d'un
    livre est **le froissement intégré** (le choix par défaut) ou **un son importé** ; coupé par défaut, activé par
    livre, comme avant. Où il se choisit, par livre ou par page, sa durée : Q8-01 à Q8-03, l'option ⭐ appliquée.
85. **Le son à essayer** (Q7-12) : Rémi n'a pas encore essayé le son ; R4-07, R4-08 et les essais du son restés ouverts
    entrent dans ses essais (`TESTS.md` §6).

**Round r5** (essai de Rémi sur `7eefb9b7`, le 2026-12-18 : « on est très proche d'un résultat qui pourrait être
validé pour une première version en release » ; ses mots : `.ai-docs/apps-011/work/round-r5/remi-2026-12-18.txt` ; le
round r5 de `tasks.md` §13 ; design §19e) :

86. **La garde comme une page** (R5-01) : « la garde est encore déchargée quand on change de page, ce qui crée toujours
    l'effet d'apparition après son chargement ; je pense que cette dernière devrait être gérée comme une page, qui elle,
    peu importe le contenu, n'a visiblement pas de problème d'apparition » : la garde suit **le chemin des pages**
    (préchargement, conservation), sans cas particulier, pour toutes les reliures et les deux gardes.
87. **Le lot 8 tranché** : « 1, A. 2, A. 3, A. 4, A. » — le bruit de page est un son de la liste du livre (Q8-01 A),
    un seul pour tout le livre (Q8-02 A), joué au plus 3 s avec fondu, au plus 3 à la fois (Q8-03 A) ; la qualité 3D
    est automatique seulement, le Lab seul la force (Q8-04 A). C'est ce que le code fait depuis le round r4.
88. **Confirmé par Rémi** : plus de bandes blanches sous « haute » (« je confirme ne plus avoir les pages avec les
    traits blancs en qualité inférieure à high ») ; plus d'apparition des agrafes. Une agrafe **parfois visible à
    travers la page pendant un tournage lent** est **acceptée pour la V1** (« bien plus propre que l'apparition,
    acceptable pour la qualité souhaitée pour la V1 ») : rien n'y change.
89. **Une passe de qualité avant la release** : « faire une passe complète de vérification de niveau de qualité de la
    codebase pour tous les ajouts apportés par cette lourde feature afin de continuer à maintenir une codebase propre,
    moderne et maintenable » : la méthode d'ARCH-004 (mesures, revues par zone, « À faire » corrigés sans changement de
    comportement, de protocole, de schéma ni de format ; « À décider » au lot 9), puis la porte complète.

**Lot 9** (la passe de qualité, `.ai-docs/apps-011/QUESTIONS-9.md` ; réponses de Rémi le 2026-12-18, ses mots :
`.ai-docs/apps-011/work/round-r5/remi-q9-2026-12-18.txt` ; tâches 13.10 et 13.11) :

90. **Aucune compatibilité avec les formes de développement** (Q9-01 B) : « puisque c'était des versions de
    développement en local il est accepté et logique de ne plus les prendre en charge » : le livre (`book.json`, `.mph`),
    le manifeste d'un livre publié, le préréglage du lecteur et le document du Dessin ne lisent que leurs **formes
    actuelles** ; les montées, les valeurs par défaut « pour les livres d'avant », la lecture d'un manifeste v1 (modèle,
    serveur, lecteur) et la « v3 précoce » du Dessin partent. Les numéros de version restent ceux d'aujourd'hui. **Dès la
    première release, la compatibilité entre versions publiées est exigée** ; sa politique sera discutée en temps voulu.
91. **Le poids d'un envoi compté au fil de l'eau** (Q9-02 B) : le serveur compte les octets reçus pour un livre et refuse
    le fichier qui ferait dépasser sa limite **avant de le stocker**, avec le message d'aujourd'hui.
92. **La mention de three.js gardée** (Q9-03 A) : le fichier du lecteur garde la mention de licence MIT de three.js
    (rien de visible).
93. **La licence de LAME** (Q9-04 A) : le fichier de licence livré avec l'extension suffit pour l'instant ; la
    présentation des licences sera reprise plus tard.
94. **« Ajuster la zone aux marges » sur une page** (Q9-05 A) : dans le menu d'une page texte et ses réglages.
95. **Les échecs dits** (Q9-06 B) : un message bref quand la version gardée à la sortie ou l'état en ligne ne
    s'enregistrent pas ; l'erreur d'un son illisible dans « Terminer › Présentation » ; un moteur 3D qui ne se charge
    pas met une erreur **à la place de l'aperçu seulement**, avec « Réessayer ».
96. **Les outils du Dessin repliés dans un panneau bas** (Q9-07 A) : aussi dans le Dessin, écrit dans sa spec.
97. **Les numéros de la spec dans le code** (Q9-08 A) : les `F-`, `T-`, `D-` restent ; les « § n.n » partent ; le
    garde-fou des commentaires écrit l'exception et refuse les numéros de round.
98. **Le contrôle du Lab moins cher** (Q9-09 C) : les gardes vérifiées par la géométrie sur deux reliures et par les
    pixels sur une, avec un témoin qui prouve que le contrôle voit encore l'ancien défaut ; les très grandes pages sur
    le seul livre relié. Rémi : « il faut qu'on améliore notre méthode de test », limitée pour cette V1 aux points
    soulevés.
99. **La CI des tests de bout en bout** (Q9-10, validée par Rémi : « Je valide les proposition pour les test ci que tu as
    fait ») : à chaque demande de fusion et poussée sur `main`, toutes les autres suites et un **court passage du livre**
    (un ensemble d'étapes nommé `smoke` : créer un livre, écrire, l'aperçu, une sortie, publier) ; la **suite du livre
    complète, Lab compris**, seulement à la demande (`workflow_dispatch`), et **obligatoire dans la porte locale avant
    chaque release** (`RELEASE.md`) ; une limite de temps sur chaque job ; le contrôle EPUB dans son propre job.
100. **Les bancs du premier jalon supprimés** (Q9-11 A), avec leurs trois dépendances ; leurs conclusions restent dans
    ce design.
101. **Petites décisions** (Q9-12) : (a) l'EPUB n'écrit plus d'images PNG ; (b) les **noms enregistrés des reliures
    sont renommés** maintenant, un vocabulaire propre et le même partout (modèle, `.mph`, manifeste, serveur, lecteur,
    tests, spec), sans alias (décision 90) ; (c) dans le lecteur 2D de secours, − et + font un **zoom simple de la
    double page**, qu'on peut faire glisser ; (d) three.js reste en 0.170 pour la V1, la 0.187 essayée sur une branche à
    part ; (e) les deux copies de three.js restent ; (f) Échap annule le glisser d'une page ou d'un son ; (g) les champs
    en millimètres de la couverture du PDF se ramènent dans leur plage comme les autres nombres ; (h) la transparence
    d'une couleur de texte est gardée dans les deux sens (texte simple ↔ texte riche) ; (i) les polices fournies ont
    **leur propre dossier**, hors de l'éditeur du Dessin, garde-fous mis à jour.
102. **Les boutons du lecteur tournent les pages** (R6-01) : « sur le player lorsqu'on publie ou téléchargé en un fichier
    le livre les boutons pour changer les pages dans l'interface ne fonctionne pas » — ◀ et ▶ (et − / +) du livre
    publié et du HTML téléchargé tournent les pages comme les flèches du clavier ; un défaut, pas une règle nouvelle,
    corrigé avec des tests limités au défaut (ses mots).
103. **Les gardes dans l'EPUB** (R6-02) : « le outpub epub ne comporte pas la page de guard qu'il faut donc ajouter
    correctement dans ce format » — l'EPUB montre les gardes à leur place, comme les planches du livre et du PDF :
    la couverture seule à droite, la garde de devant à gauche face à la page 1, …, la dernière page à gauche face à
    la garde de fin, la quatrième seule à gauche.
104. **Le lien d'un livre envoyé directement dans le chat** (R6-03) : « lorsqu'on publie un livre et qu'on souhaite le
    partager dans le chat l'url est juste mis dans le chat au lieu d'être directement partagé » — « Envoyer le lien
    dans le chat » **envoie** le message (le lien seul), comme « Envoyer » des Stickers ou du Navigateur ; il n'est
    plus posé dans le champ. Toujours pas de ligne de chat propre aux livres dans ce round : une carte du livre dans le
    chat, l'intégration aux autres applications (aperçus, oEmbed…) sont étudiées (`.ai-docs/apps-011/R6-PARTAGE.md`)
    et proposées à Rémi (`QUESTIONS-10.md`) avant tout code. **Le lien cliquable** : un lien du chat est une adresse
    dont le nom d'hôte finit par une extension en lettres (`findLinks`) ; en développement, l'adresse des livres est
    une adresse IP (`http://127.0.0.1:…`) : ni lien, ni aperçu (la récupération sûre refuse le bouclage). Le `http://`
    n'y est pour rien ; en production (`https://<domaine des livres>/…`) le lien est cliquable. Les règles des liens
    ne changent pas sans Rémi (question du lot 10).
105. **Le lien en développement reste du texte** (Q10-01 B) : « on verra plus tard si on a besoin de mettre en place cela
    pour notre application » — l'adresse des livres de développement reste `http://127.0.0.1:…`, les règles des liens
    du chat ne changent pas ; rien à faire.
106. **Les robots d'aperçu peuvent lire les livres** (Q10-02 A) : `robots.txt` de l'hôte des livres autorise seulement
    les robots d'aperçu de lien (X, Facebook / Messenger, LinkedIn, Discord, Telegram, Slack, par leurs noms
    documentés) ; tout autre robot, les moteurs de recherche compris, reste refusé, et chaque réponse garde
    `X-Robots-Tag: noindex, nofollow`.
107. **Les balises et l'image d'aperçu complétées** (Q10-03, les six recommandations : « Je valide les 6
    recommndation ») : (a) `og:site_name` « Ma Petite Histoire » (le nom de l'outil, jamais Slopesque) ; (b)
    `og:locale` (`fr_FR` / `en_US`), `og:image:type`, `og:image:alt` et `twitter:image:alt` (« Couverture de
    « *titre* » ») ; (c) `theme-color` = le fond uni du livre, sinon le bleu nuit ; (d) `twitter:label1/data1`
    « Auteur » et `twitter:label2/data2` « Pages » (Slack) ; (e) une **icône neutre** (un petit livre, sans marque)
    pour l'onglet (`favicon`) et Apple (`apple-touch-icon`) ; (f) l'adresse de l'image d'aperçu **change à chaque
    version publiée** (`og.jpg?v=…`), et l'image est **allégée** au-delà d'environ 550 Ko (WhatsApp veut moins de
    600 Ko).
108. **Un livre retiré efface ses aperçus dans Slopesque** (Q10-04 A ; bloque la release) : au retrait, à l'expiration
    (au ménage), à la suppression par l'admin (`books:delete`) ou avec le compte (`accounts:delete`), et quand un
    livre quitte un nom en se republiant sous un autre, le serveur oublie l'aperçu gardé de cette adresse (Redis) et
    **retire l'aperçu des messages du chat qui y mènent** ; les salons ouverts le voient aussitôt. La confirmation de
    « Retirer… » dit aussi : « Les aperçus déjà envoyés dans d'autres applications peuvent y rester. »
109. **Ce que montre le chat pour un lien de livre : à décider sur maquettes** (Q10-05 : « B mais besoin de voir une
    maquette pour les trois possibilité afin de me décider ») : les options A (aperçu natif, M1), B (carte de livre, M2)
    et C (l'aperçu Open Graph d'aujourd'hui) sont maquettées côte à côte (`.ai-docs/apps-011/MAQUETTES-R7.md`) ; rien
    n'est codé avant le choix de Rémi.
110. **« Lire » ouvre le livre comme tout lien du chat** (Q10-06 A) : le petit menu « Navigateur · Nouvel onglet »,
    quelle que soit l'option retenue à la décision 109.
111. **Partager hors de Slopesque** (Q10-07) : (a) le bouton « Partager » du livre publié (M3) est maquetté d'abord
    (« besoin de maquette pour le point a seulement »), Rémi décide ensuite ; (b) la carte Discord et (c) oEmbed,
    JSON-LD, vidéo d'aperçu : **pas pour la V1** (la recommandation, Rémi ne les a pas demandés).

112. **Le livre dans le chat : la carte de livre** (Q10-05 B, maquette M2 ; « je choisi donc le style B quitte à
    augmenter la version du protocole et donc forcer la mise à jour avec la prochaine release ») : « Envoyer le lien dans
    le chat » envoie un message d'une **nouvelle sorte `book`** par l'intention **`book:send`** (le verbe `send` de la
    liste fermée des noms du fil : « envoyer aux joueurs du salon un message du chat ») ; le serveur vérifie que le
    livre est en ligne et à ce joueur, écrit lui-même les données de la carte (titre, auteur, nombre de pages
    intérieures, couverture réduite, adresse, fin) et la tient juste : « Prolonger », republication sous le même nom,
    et hors ligne dès que l'adresse ne mène plus au livre (retrait, ménage, `books:delete`, autre nom), aux mêmes
    endroits que la purge des aperçus (décision 108). « Lire » ouvre le menu des liens (décision 110). **Le protocole
    passe à 3** : la prochaine release est une version incompatible avec `--min-extension` (0.3.0, portée « tout »),
    sans aucun reste pour l'ancienne extension.
113. **« Partager » dans le livre publié, avec un menu moderne** (Q10-07 a : « je valide le placement pc et téléphone
    qui est propre ») : la place maquettée (ordinateur : dans la barre ; téléphone : le bouton rond seul en haut à
    droite) ; un appui ouvre un menu (feuille sur téléphone, bulle au-dessus du bouton sur ordinateur) : **d'abord
    « Copier le lien », séparé par un trait**, puis une **rangée d'icônes rondes qui défile à l'horizontale** des
    partages courants (choisis par l'étude `.ai-docs/apps-011/R8-PARTAGE-MENU.md`) et « Plus… », le partage du système
    là où le navigateur l'a. Aucun script ni fichier d'ailleurs ; icônes de marques copiées d'une source CC0 avec leur
    avis ; jamais dans le fichier téléchargé ; aucune marque de Slopesque.
114. **Les phrases de « Retirer… » restent** (« Le lien ne marchera plus. Les aperçus déjà envoyés dans d'autres
    applications peuvent y rester. Le projet reste sur cet appareil. ») : « cohérent avec la réalité et permet de
    comprendre que ce n'est pas suppression mais bien une dépublication ».
115. **La console compte les deux** (« je te laisse trancher ») : `books:list` et `books:show` disent les pages
    intérieures, comme l'atelier, et les images de page (couvertures et gardes comprises), chacune nommée ; l'interface
    graphique de la console viendra avec ADMIN-001.
116. **L'icône reste telle quelle** : la couverture sur le fond choisi ; « c'est aussi à l'utilisateur de faire un choix
    lisible ».
117. **Ce qui reste avant la release** : listé dans `.ai-docs/apps-011/AVANT-RELEASE.md` (Essentiel, Recommandé, Peut
    attendre), pour « minimiser les développements complémentaires et réaliser une release le plus tôt possible une fois
    l'app validée » ; rien de cette liste n'est développé dans ce round.

118. **Le QR code du livre publié : le télécharger et le copier** (round r9 ; « il faut en plus des bouton copier le
    lien, ouvrir, envoyer dans le chat avoir ensuite un bouton télécharger le qr code afin de choisir entre le
    télécharger en png, jpg et si il est facilement disponible en svg pour n'avoir aucune perte du au format » ; « Un
    clique droit sur le code qr doit aussi permettre de le copier avec un menu custom afin de le mettre en image dans le
    presse papier ») : dans le bloc « Partager » de l'atelier, après « Copier le lien », « Ouvrir » et « Envoyer le lien
    dans le chat », un bouton **« Télécharger le QR code »** propose **PNG, JPG et SVG** (le SVG : le code sans aucune
    perte) ; un **clic droit** sur le code (ou la touche Menu, Maj+F10 sur le code qui a le focus, un appui long au
    doigt) ouvre le **menu du jeu** (`ContextMenu` de `design/`, jamais celui du navigateur) avec **« Copier l'image »**
    (le code en PNG dans le presse-papiers) et les trois téléchargements.
119. **La méthode de partage et le menu du round r8 sont validés tels quels** (« Pour le reste je valide la méthode de
    partage et le menu que tu as fait ») : les « à confirmer » du round r8 (`AVANT-RELEASE.md` Q9) restent comme
    recommandés : Facebook par `sharer.php` ; pas de QR code dans le menu « Partager » du livre publié en V1 ; le menu suit
    le thème clair ou sombre du système et la barre garde son verre sombre ; l'intention `book:send`, le champ
    `pageCount`, la phrase de la console après `books:delete` et « Lien envoyé dans le chat ». `sms:?&body=` sans
    destinataire reste à essayer sur de vrais téléphones pendant la recette en production.
120. **G1 fermé : le rendu actuel du livre est celui de la V1** (« je valide le rendu actuel du livre alors on peut
    conserver les paramétrage actuel ») : le préréglage `packages/book-reader/presets/default.json` est figé tel quel
    (tâche 4.12). **Le Lab reste, pour le développement seulement** (« le lab n'a pas sa place en prod et doit bien être
    uniquement sur le local dev ») : ni dans l'extension publiée, ni dans l'image du serveur ni sur l'hôte des livres, ni
    dans le lecteur d'un livre publié ou téléchargé ; une vérification de la construction le garde. S'il coûte à `pnpm
    dev` alors que personne ne l'ouvre, il ne démarre qu'avec une option de plus à la commande ; sinon, rien ne change
    (« si ce n'est pas gourmand alors on conserve la méthode actuel ») : tranché par la mesure (design §19j).
121. **La vérification complète vient après la validation de Rémi** (« on la fera une fois que j'aurais validé le rendu
    des derniers changements à faible impact comme ça cela nous servira de vérife de qualité de codebase avant de merge
    notre nouvelle apps sur main puis ensuite on fera la release une fois la ci entièrement passé ») : Rémi essaie les
    changements du round r9, confirme les points essentiels et valide l'application ; puis une seule porte complète,
    qui sert aussi de contrôle de qualité de la base de code avant la fusion dans `main` ; la release vient une fois la
    CI entièrement passée. Les autres questions de `AVANT-RELEASE.md` (Q2, Q4 à Q8) restent ouvertes jusqu'à sa
    validation.
122. **La carte d'un livre compte comme non lue, comme un document** (audit final AF-1 ; demandé par Rémi) : la carte
    d'un livre envoyée par un autre joueur compte dans les non lus du chat et dans la pastille de l'icône, comme `doc` et
    `proposal` ; la sorte `book` rejoint les sortes comptées.

## What Changes

- **Nouvelle application « Ma Petite Histoire »** (`apps/web/src/features/book/`, id `book`, mémoire `device`) :
  animation d'accueil, accueil (recherche, filtres, cartes), paramètres propres (auteur, stockage, général), nouveau
  livre, **atelier adaptatif** (large, normal, étroit, bas, plein écran), pages groupées par planche, couvertures et
  tranche, propriétés, contrôle d'impression, versions, gros livres, aperçu 3D instantané, Terminer (présentation et
  cinq sorties), sons (import, encodage MP3, frise), `?book-lab`.
- **L'éditeur de page est le Dessin** (profil « page de livre ») et **le texte riche y entre** par un calque `rich` et un
  **mode texte riche** ouvert comme une composition, où l'interface du Texte riche remplace celle du Dessin, avec
  Annuler / Rétablir contextuels.
- **Stockage dans l'extension** : OPFS (une page par fichier) + index IndexedDB, replis, verrou par livre,
  `unlimitedStorage`, `.mph` (partage et sauvegardes, automatiques dans Téléchargements).
- **Deux paquets** : `packages/book` (`@slopesque/book`, le modèle pur) et `packages/book-reader`
  (`@slopesque/book-reader`, le moteur three.js et le lecteur, ESM et IIFE).
- **Sorties dans le panneau** : HTML unique (`file://`, hors ligne), archive site, EPUB 3 fixe (EPUBCheck en CI), PDF
  écran / imprimeur / couverture par un écrivain PDF maison.
- **Publication** : module serveur `apps/server/src/books/` (nom d'adresse choisi, tickets, envois validés, page
  assemblée par le serveur avec son propre lecteur, service par l'en-tête `Host` sur `<domaine des livres>`, 30 jours,
  « Prolonger », « Retirer », console `books:*`, santé), « Envoyer le lien dans le chat », QR code.
- **Éditeurs étendus, sans changement pour leurs hôtes** : Dessin (document v3 : `pin`, format `fixed`, calque `rich`,
  `reframe`, `coverBox` ; props et poignée de l'hôte ; niveau texte et historique de remplacement ; rendu d'une boîte ;
  seize polices) ; Texte riche (dialecte `book`, parties du profil, boîte `DocBox`, `BookDocView`, `fitScale`, et le
  **choix de la police** dans l'application Texte riche).
- **Bibliothèque** : sélecteur de nombre, menu contextuel, cadre plein panneau, champ de recherche, `QrCode`, icônes du
  livre.
- **Son** : l'aperçu comme source du lecteur de l'en-tête, la sortie unique de Slopesque.
- **Extension** : `unlimitedStorage`, `downloads` facultative, CSP `script-src 'self' 'wasm-unsafe-eval'`.
- **Protocole** (le protocole peut casser, règle du dépôt) : `hello.books` (requis, nullable), `book:check-name`,
  `book:get-ticket`, `book:list`, `book:extend`, `book:unpublish` ; routes HTTP d'envoi.
- **Garde-fous** : `apps/web/scripts/book-boundaries.mjs` et son test ; `richtext-boundaries` et `feature-imports`
  étendus ; budget de poids du moteur.
- **Round r1** (retours de Rémi du 2026-12-16, `R1-01` à `R1-18`) : l'atelier (bouton de la page, « Voir le livre »,
  ton, décalage au changement de page, page texte sans perte, icônes), le Dessin (outil Insérer, correction du fond,
  titre en étroit), le Texte riche (« Plus d'outils » qui défile, sous-menus de réglage), l'onglet Sons dans
  l'historique, l'accueil qui attend le moteur 2 s, et le moteur (post-process simplifié, tournage lissé à zone morte,
  couvertures intérieures gardées, recentrage du livre fermé, ΔE2000 ≤ 6).
- **Round r2** (second retour de Rémi du 2026-12-16, `R2-01` à `R2-04`) : le bouton de la page placé selon la hauteur,
  le contraste des tons givré et sombre sur toutes les surfaces de l'éditeur, le bouton de ton dans les applications
  Texte riche et Propositions, et la **reliure** : `Book.binding` (relié ou non relié, avec sa finition), livre en
  version 2 et `.mph` en version 2 (un livre d'avant devient relié), manifeste en version 2, couverture souple éditée
  comme une page, contrôle d'impression et PDF couverture du livre agrafé, couverture souple qui se plie dans le moteur,
  Lab et préréglages.
- **Round r2b** (réponses de Rémi au lot 7, `R2B-01` à `R2B-06`) : la garde bord à bord des couvertures souples ; une
  troisième reliure **« Dos carré collé »** (`{ kind: 'perfectbound'; finish }`, dans la version 2 du livre et du
  manifeste, jamais publiée : pas de nouvelle version), son dos calculé, son texte au-delà de 5 mm, son PDF couverture
  avec dos, son livre 3D au dos plat ; les prédicats `isSoft`, `isStapled`, `hasSpine` ; deux agrafes dans le livre
  agrafé ; les conseils d'impression (multiple de 4, livre trop épais, trop mince) dans le seul chemin d'impression ; la
  zone principale d'une page texte sous les calques ; l'outil Insérer partagé par le Dessin.
- **Round r3** (essai de Rémi sur `94d94716`, `R3-01` à `R3-13`) : la barre d'outils sans bande vide en panneau étroit
  et bas ; l'alignement vertical à côté de l'horizontal dans les outils d'écriture ; une **taille de police standard**
  (le point) commune au Dessin, au Texte riche et aux pages ; l'outil Texte qui trace une **zone de texte** au
  cliquer-glisser ; la note de l'ajustement plus large, avec « Accepter la taille réduite » ; « Vérifier » dans le « ⋯ »
  d'une page, l'onglet **Impression** des propriétés filtré par page ou livre, et « Contrôler » / « Contrôlé » sur chaque
  alerte, gardé dans le livre ; le pli du livre agrafé qui suit la couverture, sans halo ; la gouttière tenue et une fin
  de tournage amortie, sans interpénétration, mesurées ; tous les liens publics sur `BOOKS_PUBLIC_URL` ; le **livre de
  présentation** à l'accueil de l'hôte des livres, sans marque de Slopesque.
- **Round r4** (essai de Rémi sur `307056c6`, `R4-01` à `R4-08`) : les agrafes du livre ouvert posées d'avance, sans
  apparition ; les gardes et toute texture qu'on revoit gardées, sans rechargement visible ; aucune bande claire à la
  gouttière à aucun niveau de qualité, le niveau propre inchangé ; le curseur du texte riche dans la couleur du texte,
  le bouton de couleur qui la montre, sa fenêtre sur la surface du thème ; un petit lecteur dans la fenêtre d'import
  d'un son ; le **bruit de page du livre** : le froissement intégré ou un son importé (`pageTurnSoundId` du plan des
  sons et du manifeste, dans leur version 2, jamais publiée).

## Choix par défaut

Décidés sans question (`QUESTIONS-5.md`, « Ce que l'étude a tranché »), proposés par la spec (🟡) ou tranchés le 2026-12-14 (1, 12, 14) :

1. Id `book`, icône livre ouvert, **teinte 258** (celle des maquettes ; décidée le 2026-12-14).
2. Une page de livre compte **300 px par pouce** (le PDF imprimeur sort 1:1) ; repères jamais rendus ; flèches au mm.
3. La boîte d'un texte riche se manipule comme une zone (le texte se replie, la taille reste) ; ajustement automatique,
   alerte sous 10 pt.
4. Texte d'un livre : ni mentions, ni emoji du salon, ni GIF, ni cases, ni code, ni tableaux, ni liens ; en plus :
   couleur, surlignage, police, taille, interligne, justifié.
5. Le calque texte riche est montré au repos par une image calculée par l'hôte (repli : mise en page par Fabric si le
   banc de M0 l'exige).
6. Pas de cloisonnement par site ; deux panneaux sur un livre : le second en lecture seule.
7. Le serveur **assemble** le livre (jamais de HTML ni de script d'un joueur), CSP stricte, `noindex`, aucun cookie ;
   tout ce qui se télécharge se fabrique dans le panneau ; PDF par un écrivain maison (pdf-lib n'est plus maintenu).
8. EPUBCheck dans la CI seulement ; `pnpm check` le saute si Java manque.
9. Un son du livre et une vidéo du Navigateur jouent ensemble ; un seul son du livre à la fois ; la frise d'un gros livre
   défile, « Tout voir ».
10. Le ✕ du Dessin est caché dans l'atelier ; « ‹ » ramène à l'accueil. Panneau bas : agrandir proposé une fois.
11. Règles du nom d'adresse : pliage (minuscules, accents ôtés, espaces et ponctuation en tirets), `[a-z0-9-]`, 4 à
    60 caractères, liste fermée de noms réservés ; une fois en ligne, l'adresse ne se renomme pas (retirer puis publier
    sous un autre nom).
12. Un livre publié ou téléchargé **reprend son ambiance en fondu** quand on revient sur son onglet ; l'aperçu de
    l'atelier attend le bouton lecture (décidé le 2026-12-14).
13. Au toucher, un appui sur l'icône du son ouvre la jauge, un second appui coupe.
14. Le job `e2e` de la CI installe aussi **Firefox** et rejoue sur le livre HTML téléchargé l'ouverture hors ligne, la
    couverture rendue, une page qui tourne et les sons décodés (X-H2, X-H3, X-H5 ; décidé le 2026-12-14).

## Hors périmètre / plus tard

- Application autonome, serveur local, `pnpm lab`, Lab dans une release, déploiement par SSH : retirés.
- **Ouvrir l'atelier dans un onglet** ; application de bureau **Tauri** (après MPH, avec des limites plus larges pour les
  données locales).
- **Toute animation dans un livre** (rien de préparé).
- **Lien « Signaler »** et sa route (l'admin retire sur demande).
- Stockage par appareil plutôt que par serveur et compte (plus tard, pour toutes les applications) ; « Copier dans un
  dossier ».
- Mode texte riche dans l'application Dessin (à voir avec l'usage).
- Atelier en anglais (si Slopesque devient multilingue).
- Pistes : PDF/X-4, texte vectoriel dans le PDF, textures compressées KTX2, collaboration, ligne de chat propre aux
  livres, variante Kindle.
- **Partage du lien** (lot 10) : carte Discord, oEmbed, JSON-LD, vidéo d'aperçu (décision 111 b, c) ; le lien cliquable
  en développement (décision 105) ; la carte de livre ou l'aperçu natif dans le chat et « Partager » sur la page du
  livre attendent le choix de Rémi sur maquettes (décisions 109, 111 a).
- ARCH-005 : après MPH, hors de ce changement.
- **Reliure** : l'intérieur de la couverture souple en vraies pages à composer (Q7-01 B, non retenue : c'est une garde) ;
  une épaisseur de papier ou un grammage à choisir (le dos carré collé prend la valeur commune des imprimeurs) ; ~~une
  troisième reliure « dos carré collé » et des agrafes dans le livre 3D~~ (demandées par Rémi au lot 7, Q7-02 B et
  Q7-03 B : round r2b).

## Impact

- **Specs** : `book-app`, `book-storage`, `book-reader`, `book-export`, `book-publish` (nouvelles) ; `draw-app`,
  `richtext-app`, `external-services` (modifiées) ; `personal-apps`, `sound`, `ui-library`, `extension-shell`,
  `code-architecture`, `data-retention`, `admin-console`, `repo-and-secrets`, `media-storage` (ajouts).
- **Paquets** : `packages/book` et `packages/book-reader` (nouveaux) ; `packages/draw` (document v3, calque `rich`,
  opérations, profil, polices) ; `packages/shared` (`BookDoc`, marque `font` du chat, environnement `BOOKS_*`,
  protocole `book:*`, `hello.books`, limites) ; `packages/book` en version 2 au round r2 (reliure, manifeste v2, `.mph`
  v2), la troisième reliure du round r2b dans cette même version 2 ; au round r3, les alertes contrôlées du livre
  (même version 2, jamais publiée) et, dans `packages/draw`, la zone de texte d'un texte simple et la taille en points ;
  au round r4, le son importé du bruit de page (`pageTurnSoundId`, même version 2 du livre, du `.mph` et du manifeste).
- **Web** : `features/book/` ; `features/draw/editor/` et `features/richtext/` (extensions derrière le profil et des
  props facultatives) ; `features/apps/` (catalogue, registre) ; `design/` (pièces, icônes, `QrCode`) ; `lib/`
  (`keep-picture.ts`, `audioContext()` de la sortie du son) ; `main.tsx` (`?book-lab`) ; `scripts/` (frontière) ; au
  round r2, les jetons du ton de verre (`design/tokens`, `GlassToneProvider`) et le bouton de ton dans les applications
  Texte riche et Propositions ; au round r3, l'onglet « Impression » des propriétés, « Vérifier » et « Contrôlé » ; au
  round r4, le curseur et l'outil de couleur du Texte riche (tous ses hôtes), le lecteur de la fenêtre d'import d'un son
  et le choix du bruit de page.
- **Serveur** : `src/books/`, `db/tables/books.ts` + migration (`books`, `book_files`), `admin/books.ts`, étape `books`
  de la rétention, santé `services.books`, l'image Docker construit aussi `book-reader` ; au round r3, le livre de
  présentation de l'hôte des livres (son script et son budget de poids) ; au round r4, la validation du son du bruit de
  page dans le manifeste.
- **Extension** : manifeste (`unlimitedStorage`, `downloads` facultative), CSP (`'wasm-unsafe-eval'`), `persist()` sous
  Firefox ; taille du paquet (moteur, encodeur, polices chargés à la demande).
- **Infra et outils** : bloc Caddy des livres, `pnpm deploy:prod --books`, `PROD_BOOKS_URL` ; `.env.example` ;
  `ADMIN.md`, `RELEASE.md`, `CLAUDE.md`, `ARCHITECTURE.md` ; actions de Rémi dans `MANQUES.md` (DNS du domaine des
  livres, `.env`, premier déploiement).
- **Dépendances et licences** : `three` (MIT), `fflate` (MIT, déjà au dépôt), une capture DOM légère (MIT, choisie au
  banc), l'encodeur MP3 (LAME, LGPL, isolé), une bibliothèque de QR (MIT) ou du code à nous, `tweakpane` (MIT, dév.),
  `pdf-lib` (MIT, tests seulement), six polices OFL ; EPUBCheck (CI).
- **Tests** : unitaires des deux paquets, de `draw` et `shared` ; composants ; serveur (`books*.test.ts`) ; nouvelle
  suite e2e `book` ; preuves visuelles ; bancs de M0 ; non-régression de toutes les suites existantes.
- **Développement** : branche `feat/book-app`, fusion dans `main` seulement après la validation de Rémi.
