## ADDED Requirements

### Requirement: Registre des applications
Le panneau SHALL tenir un registre des applications personnelles, les mêmes pour tous les joueurs. Chaque application
MUST déclarer : un identifiant, un nom, une icône de la bibliothèque, une couleur (une teinte, dessinée comme la couleur d'un joueur), un état
(`ready` : ouvrable ; `soon` : « Bientôt », visible mais jamais ouvrable), sa mémoire (`device` : partagée entre les
salons ; `room` : propre à chaque salon, pour une application à données serveur) et son chargement. Le code d'une
application MUST être un morceau séparé, chargé seulement à sa première ouverture (rien au démarrage du panneau),
pendant laquelle sa scène dit « Chargement… ».

Le registre MUST inscrire **Sondage** (prête) et, en « Bientôt » : Navigateur, Texte riche, Dessin, Paquets de cartes,
Stickers et emoji, Mon ESN, Paroles.

#### Scenario: Rien chargé avant l'ouverture
- **WHEN** Léa ouvre le panneau et n'ouvre aucune application
- **THEN** le code du Sondage n'est pas chargé ; il l'est à sa première ouverture

### Requirement: Bulles du salon et des applications dans l'en-tête
Dès qu'un salon est ouvert, l'en-tête SHALL montrer, entre la marque et la clé du salon : la bulle **Salon**, un
séparateur vertical, la bulle **Applis**, puis les bulles des **applications ouvertes** (5 au plus), chacune
réduite à son icône : aucun nom n'est écrit sous une bulle (l'icône parle, l'infobulle dit le nom complet). Chaque
bulle MUST être un bouton nommé (« Salon », « Applications », le nom de l'application) et porter une infobulle.

- **Salon** : toujours nommée « Salon », l'icône de l'activité du salon (le chat, les cartes, le Demi-disque…), une
  infobulle de la bibliothèque qui dit l'activité (« Salon · Tarot à 4 ») et, s'il y en a, la raison de son point.
  Elle MUST être active (anneau d'accent) quand aucune application n'est affichée et que le lanceur est
  fermé ; un clic ramène l'activité du salon.
- **Applis** : nommée « Applis », infobulle « Applications » ; active tant que le lanceur est ouvert ; un clic
  l'ouvre ou le ferme.
- **Une application ouverte** : un disque à sa couleur, son icône en blanc ; active quand elle est affichée ; une
  petite **✕** toujours visible (« Fermer <nom> ») en haut à droite, un point rouge éventuel en haut à gauche.

Les ouvertes MUST être rangées de la plus récemment ouverte ou affichée (à gauche) à la moins récente. Afficher une
application déjà ouverte MUST la ramener à gauche, les autres glissant à droite ; une nouvelle MUST arriver par le
bas, à gauche, les autres glissant à droite ; une fermée MUST descendre et disparaître. Sous
`prefers-reduced-motion`, rien ne bouge. Quand elles ne tiennent pas, **seules les ouvertes** MUST défiler
horizontalement (molette, glisser au pointeur, un ascenseur fin en bas) ; Salon et Applis restent fixes et visibles ;
une bulle qui porte un point rouge et que le défilement cache reporte son point sur Applis.

#### Scenario: Rouvrir une application ouverte
- **WHEN** Léa a ouvert Sondage puis Dessin (Dessin à gauche) et clique sur la bulle Sondage
- **THEN** Sondage glisse à gauche, Dessin à droite, et la scène montre le Sondage

#### Scenario: Beaucoup d'applications dans un panneau étroit
- **WHEN** cinq applications sont ouvertes dans un panneau de 360 px
- **THEN** Salon et Applis restent en place ; les bulles des applications défilent seules, sans élargir la page

### Requirement: Lanceur d'applications
La bulle Applis SHALL ouvrir le lanceur : un voile de verre dépoli clair sur **la scène seulement** (le volet de
gauche et son chat restent visibles et utilisables, l'en-tête aussi), la scène floutée dessous. Il MUST montrer le
titre « Applications », une ligne (« Pour toi : le salon continue sans toi, rien n'est montré aux autres avant
l'envoi. »), une ✕ « Fermer les applications », et la grille des applications : leur icône dans un disque à leur
couleur, leur nom dessous ; autant par ligne que la largeur le permet ; la grille défile verticalement. Une
application ouverte MUST porter un point sous son nom ; une application « Bientôt » MUST être grisée (disque en
pointillés), marquée « Bientôt » et désactivée. Échap, un clic sur le voile hors d'une application, la ✕ et la bulle
Applis MUST le fermer. Un clic sur une application prête MUST l'ouvrir (ou l'afficher si elle l'est déjà) et fermer
le lanceur.

#### Scenario: Ouvrir le Sondage
- **WHEN** Léa ouvre le lanceur pendant un Tarot et clique sur « Sondage »
- **THEN** le lanceur se ferme, la scène montre le Sondage, le chat est dans le volet de gauche, la bulle Sondage
  apparaît à gauche des ouvertes, active

#### Scenario: Une application pas encore faite
- **WHEN** Léa clique sur « Dessin » (« Bientôt »)
- **THEN** rien ne s'ouvre

### Requirement: Mode applications et mode salon
Quand une application est affichée, la scène SHALL la montrer à la place de l'activité du salon et le chat SHALL
passer dans le volet de gauche, exactement comme pendant une activité de groupe (mêmes onglets, même compteur de
messages non lus, un vote qui s'ouvre l'y montre). La bulle Salon MUST ramener l'activité du salon (et le chat sur la
scène pendant le Chat). Pendant ce temps le salon MUST continuer de vivre : événements, chat, tours, minuteurs, à jour
au retour ; l'activité du salon reste montée, masquée. Les applications ouvertes MUST rester montées, masquées quand
une autre est affichée, et garder leur état. Rien de ce mode n'est montré aux autres joueurs.

#### Scenario: Revenir au salon
- **WHEN** Léa prépare un sondage dans l'application pendant qu'Hugo joue au Demi-disque, puis clique sur Salon
- **THEN** la scène montre le Demi-disque à jour ; en rouvrant le Sondage, son brouillon est là

### Requirement: Une application qui plante n'emporte pas le panneau
Si une application affichée lève une erreur en se dessinant, sa place sur la scène SHALL montrer le message
« Cette application a planté. » avec deux boutons : « Réessayer » (elle se redessine) et « Fermer » (la confirmation de
fermeture ci-dessus). Le salon, le chat, l'activité du salon et les autres applications ouvertes MUST continuer de
fonctionner, intacts. L'erreur MUST être écrite dans la console du panneau.

#### Scenario: Une application plante
- **WHEN** Léa a deux applications ouvertes et l'une lève une erreur en se dessinant
- **THEN** sa place montre « Cette application a planté. » ; le chat, le salon et l'autre application restent là et
  répondent

### Requirement: Fermer une application
La ✕ d'une bulle SHALL ouvrir une confirmation (`ConfirmDialog`, rouge) « Fermer « <nom> » ? » avec l'icône de
l'application et ce qui sera perdu (« Ce qu'elle garde (brouillon, réglages) sera perdu. ») ; « Fermer » MUST la
fermer, démonter son contenu et effacer sa mémoire ; « Annuler » et Échap ne changent rien. Fermer l'application
affichée MUST ramener au Salon.

Ouvrir une **6e** application SHALL d'abord demander (`ConfirmDialog`, accent) « Ouvrir « <nouvelle> » ? » : la plus
**anciennement ouverte** barrée → la nouvelle, et « Fermer « <ancienne> », la plus ancienne, pour ouvrir
« <nouvelle> » ? » ; « Fermer et ouvrir » MUST fermer la plus ancienne (mémoire effacée) puis ouvrir la nouvelle ;
« Annuler » ne change rien.

#### Scenario: Une 6e application
- **WHEN** Léa a ouvert, dans l'ordre, A, B, C, D, E, a réaffiché A, puis ouvre F
- **THEN** la confirmation propose de fermer A (la plus anciennement ouverte) ; acceptée, A est fermée et F s'ouvre à
  gauche

### Requirement: Fermeture après une semaine hors du premier plan
Une application ouverte qui n'a pas été amenée au premier plan depuis **une semaine** (7 jours) MUST se fermer
d'elle-même, comme une fermeture à la main : son contenu démonté, sa mémoire sur l'appareil effacée, la bulle retirée,
**sans confirmation**. Le panneau MUST garder sur l'appareil, pour chaque application ouverte, la date de son dernier
passage au premier plan (son affichage sur la scène, ou son départ de la scène) ; l'application affichée est au premier
plan. La règle MUST être appliquée quand les applications sont chargées (ouverture du panneau, changement de compte ou
de serveur) et ensuite toutes les dix minutes, panneau ouvert. Une application dont la date manque (gardée avant cette
règle) compte depuis sa date d'ouverture.

#### Scenario: Une application oubliée
- **WHEN** Léa a ouvert Dessin, l'a quittée pour le salon et n'y est pas revenue pendant 7 jours
- **THEN** à l'ouverture suivante du panneau, la bulle Dessin n'est plus là et ce qu'elle gardait est effacé

#### Scenario: Revenir avant la semaine
- **WHEN** Léa réaffiche Sondage au bout de 6 jours
- **THEN** le délai repart de zéro : Sondage reste ouverte une semaine de plus

### Requirement: Commande /apps
La commande du chat **/apps** SHALL ouvrir le lanceur (seule, ou `/apps menu`, « menu » en première suggestion),
exactement comme la bulle Applis ; `/apps <application>` MUST ouvrir directement cette application (affichée, ajoutée
aux bulles si elle ne l'était pas, avec la confirmation de la 6e). Le nom écrit est celui de l'application dans le
registre, sans accents ni majuscules, les espaces en tirets (`/apps sondage`, `/apps texte-riche`), ou son
identifiant : toute application du registre est ainsi atteinte sans code de plus. Une application « Bientôt » MUST être
dite et non ouverte ; un nom inconnu MUST le dire. Les suggestions listent « menu » puis les applications.

#### Scenario: Ouvrir le Sondage au clavier
- **WHEN** Léa écrit `/apps sondage` dans le chat
- **THEN** la scène montre le Sondage et sa bulle est à gauche des ouvertes

#### Scenario: Le lanceur
- **WHEN** Léa écrit `/apps menu`
- **THEN** le lanceur s'ouvre comme au clic sur la bulle Applis

### Requirement: API des applications
Une application SHALL disposer de :
- `appSlot(appId, key, initial, isValid)` : déclare une valeur (JSON) de la mémoire de l'application, gardée sur
  l'appareil, partagée entre les salons ou propre au salon selon la déclaration de l'application, relue au
  rechargement du panneau, effacée à la fermeture de l'application (à la main, ou après une semaine hors du premier
  plan) ; une valeur relue que sa vérification `isValid` refuse (celle d'une ancienne version, une valeur abîmée)
  vaut la valeur initiale ; `useAppSlot(slot)` la lit comme `useState` dans un composant, `slot.get()` / `slot.set(v)`
  hors d'un composant ; le brouillon et les réglages du Sondage (durée, secret, minimum…) sont ainsi gardés tant que
  l'application reste ouverte ;
- `useAppDot(appId)` : une fonction qui pose (ou retire) le point rouge de sa bulle ; ignorée quand l'application est
  affichée ; le point MUST s'effacer quand elle s'affiche.

#### Scenario: Un point sur une application cachée
- **WHEN** l'application Sondage, masquée derrière une autre, pose son point
- **THEN** sa bulle porte un point rouge, qui s'efface quand Léa l'affiche

### Requirement: Point rouge du Salon
Pendant qu'une application est affichée, la bulle Salon SHALL porter un point rouge quand le salon me demande
quelque chose : c'est mon tour à la table de cartes, un vote du chat est ouvert où je peux voter et ne l'ai pas fait,
ou un message non lu me mentionne (selon le réglage des notifications). Son infobulle MUST dire la raison (« à toi de
jouer », « un vote t'attend », « on te mentionne »). Le point disparaît avec sa raison ou au retour au salon.

#### Scenario: Mon tour pendant une application
- **WHEN** Léa est dans l'application Sondage et son tour vient au Trou du cul
- **THEN** la bulle Salon porte un point rouge, son infobulle dit « à toi de jouer »

### Requirement: Applications dans un panneau étroit
Sous 560 px de largeur de panneau, les bulles SHALL passer à 34 px (au lieu de 40 px), toujours sans nom visible (le nom reste le nom
accessible et l'infobulle) ; la marque perd son nom, la clé du salon se réduit à son icône (copie au clic, la clé
dans son nom accessible). Les règles restent les mêmes : Salon et Applis fixes, les ouvertes défilent, une ✕ sur
chacune. Rien ne déborde de la largeur du panneau.

#### Scenario: À 360 px
- **WHEN** Léa ouvre le panneau à 360 px avec deux applications ouvertes
- **THEN** l'en-tête tient sur une ligne, sans débordement horizontal, la clé et l'avatar visibles
