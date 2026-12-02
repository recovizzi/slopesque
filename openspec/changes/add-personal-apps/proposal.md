## Why

Le panneau ne sait montrer qu'une chose à la fois : l'activité du salon, la même pour tous. L'utilisateur veut
(APPS-001, 2026-11-25, décisions du 2026-12-01) **un second mode, les applications** : des outils ou des jeux pour soi,
ouverts à côté du salon sans le déranger (préparer un sondage, plus tard un navigateur, un éditeur, un dessin…),
comme les applications d'un téléphone. Le salon continue de vivre pendant ce temps ; on y revient d'un clic.

Ce changement pose la **coque** du mode applications ; la première application, le Sondage envoyé dans le chat, est
le changement voisin `add-poll-app` (son contenu et son serveur), branché ici par un simple point d'entrée.

## What Changes

- **Un registre d'applications** côté web : chacune déclare son identifiant, son nom,
  son icône, sa couleur (une teinte, comme les joueurs), son état (`prête` ou « Bientôt »), sa mémoire (partagée entre
  les salons, ou propre à chaque salon quand elle a des données serveur) et son chargement **à la demande** (un
  morceau de code séparé, rien chargé avant la première ouverture). Inscrites : **Sondage** (prête), et en « Bientôt »
  Navigateur, Texte riche, Dessin, Paquets de cartes, Stickers et emoji, Mon ESN, Paroles.
- **L'en-tête** : entre la marque et la clé du salon, la bulle **Salon** (toujours nommée « Salon », l'icône de
  l'activité en cours, une infobulle qui la décrit, un point rouge quand le salon me demande quelque chose pendant que
  je suis dans une application : mon tour à la table, un vote qui m'attend, une mention), un séparateur vertical, la
  bulle **Applis** (le lanceur), puis **jusqu'à 5 bulles d'applications ouvertes** (l'icône seule, sans nom dessous : le nom est dans l'infobulle, une ✕
  toujours visible), la plus récemment ouverte ou affichée à gauche. Animations : une application rouverte remonte à
  gauche, une nouvelle arrive par le bas, une fermée descend et disparaît (rien sous « Animations réduites »). Trop
  nombreuses : **seules** les applications ouvertes défilent horizontalement (molette, glisser, ascenseur fin) ;
  Salon et Applis ne bougent jamais.
- **Le lanceur** : un voile de verre dépoli clair sur **la scène seulement** (le chat du volet reste utilisable), une
  grille d'icônes (nom dessous) qui s'adapte à la largeur et défile verticalement ; un point sous une application
  ouverte ; les « Bientôt » visibles, grisées, non ouvrables. Échap, un clic à côté et sa ✕ le ferment.
- **Les deux modes** : une application affichée prend la place de l'activité du salon sur la scène, et le chat passe
  dans le volet de gauche exactement comme pendant une activité de groupe ; Salon ramène l'activité. Le salon reste
  à jour en arrière-plan (événements, chat, tours) ; les applications ouvertes restent montées (masquées) et gardent
  leur état ; 5 au plus.
- **Les confirmations** : la ✕ d'une bulle demande « Fermer « Sondage » ? » et dit ce qui sera perdu ; fermer
  l'application affichée ramène au Salon. Ouvrir une 6e demande de fermer la plus anciennement ouverte.
- **La persistance** sur l'appareil : les applications ouvertes (leur ordre) et celle affichée, retrouvées à
  l'ouverture du panneau ; une petite API (`useAppMemory`) garde la mémoire de chaque application, effacée à sa
  fermeture.
- **Les notifications** d'une application : un point rouge sur sa bulle (`useAppDot`), effacé quand elle s'affiche.
- **360 px** : les mêmes règles en plus petit (bulles de 34 px, clé réduite à son icône, marque sans son nom).

## Impact

- Specs : `personal-apps` (nouvelle : le registre, l'en-tête, le lanceur, les modes, les confirmations, l'API des
  applications, la largeur étroite) ; `panel-persistence` (les applications ouvertes et leur mémoire gardées sur
  l'appareil).
- `apps/web` : `features/apps/` (registre, modèle pur et testé, état, bulles, lanceur, scène des applications,
  confirmations, API), `lib/app-memory.ts` (le stockage sur l'appareil, testé), `features/poll/PollApp.tsx` (le point
  d'entrée du Sondage, une attente jusqu'au branchement de `add-poll-app`), `app/Header.tsx`, `app/Stage.tsx`,
  `app/LeftDrawer.tsx`, `app/App.tsx`, `app/hooks.ts`, `app/shell.css`, `features/rooms/rooms.css` (la clé réduite à
  son icône en étroit), `design/primitives/icons.tsx` (les icônes des applications et des activités).
- `tests/e2e` : `run/apps.mjs` dans la suite `run`.
- Ni le serveur, ni le protocole, ni l'extension.

## Décisions de l'utilisateur (2026-12-02)

- Une application affichée mais pas remise au premier plan depuis une semaine est fermée à l'ouverture suivante du
  panneau, comme les autres : confirmé.
- `/apps` reste disponible pendant un vote : confirmé.
- `/activity sondage` répond « Activité inconnue » (le Sondage n'est plus une activité de groupe) : confirmé, gardé tel
  quel.
- Publier dans le chat : toute application peut techniquement en avoir la possibilité (flux serveur dédiés, le
  serveur publie lui-même) ; ce qu'elle publie et ses limites se décident application par application.

## Questions ouvertes

- **Applications ouvertes par appareil ou par salon** : par appareil (et par compte) ici ; un changement de salon
  garde les applications ouvertes, la mémoire d'une application « par salon » suit le salon. À confirmer.
- **Le point rouge du Salon** : mon tour à une table de cartes, un vote ouvert où je n'ai pas voté, une mention non
  lue (selon le réglage des notifications) ; le sondage de groupe qui m'attend n'en fait pas partie (le Sondage quitte
  les activités de groupe). À affiner avec l'usage (décision du 2026-12-01).
- **Une notification cachée par le défilement** des bulles se reporte en point rouge sur Applis (maquette A). À
  confirmer.
- **Les « Bientôt »** ne s'ouvrent jamais dans la version publiée ; la version de développement peut les ouvrir en
  coquille vide pour les tests (décision 6 de `design.md`).
