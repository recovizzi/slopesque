## Why

Le mode applications (`add-personal-apps`) annonçait un **Navigateur** « Bientôt ». L'utilisateur l'a décrit le
2026-12-01 : ouvrir un site par son adresse dans l'application et y naviguer, sous son seul contrôle, à côté du salon.
Il remplace l'essai **Low Tide** (une page web externe imposée à tout le salon comme activité de groupe), dont
l'adresse, un tunnel ngrok, ne répond plus : Low Tide est retiré complètement, et avec lui l'activité « Jeux web »,
qui n'existait que pour lui. Un lien partagé dans le chat peut désormais s'ouvrir dans ce navigateur intégré.

## What Changes

- **Application Navigateur** (prête dans le registre) : une barre — pastille `http` (grise) / `https` (verte), champ
  d'adresse, Recharger, Partager, Signet — au-dessus du site, affiché dans un cadre ; on y navigue normalement.
- **Signets en suggestions** : au focus du champ, les signets s'affichent sous lui, filtrés à la frappe, chacun avec
  sa ✕ ; une suggestion ne s'applique que par **Tab** (elle remplit le champ) ou un **clic** (elle s'ouvre) ; **Entrée**
  ouvre ce qui est écrit, jamais une suggestion.
- **Pas de recherche** pour l'instant (Google refuse d'être affiché dans un cadre) : un texte qui n'est pas une
  adresse donne un message clair, rien n'est cherché.
- **Fond par défaut** quand aucun site n'est ouvert : l'icône de l'application dans sa couleur sur un halo doux, une
  ligne d'aide et les signets à ouvrir d'un clic.
- **Site qui refuse le cadre** (`X-Frame-Options`, CSP `frame-ancestors`) : une erreur de compatibilité remplace le
  cadre, avec « Ouvrir dans un nouvel onglet » ; l'utilisateur change l'adresse. De même une page `http` sur une page
  `https` (contenu mixte bloqué par le navigateur) et un site injoignable.
- **Suivi de navigation** : la permission `webNavigation`, **facultative** (`optional_permissions`, aucun
  avertissement à l'installation), demandée au premier usage depuis un geste. Elle suit l'adresse pendant la
  navigation et détecte le refus du cadre. Refusée : le partage est bloqué, avec l'explication et « Autoriser le suivi »
  pour la redemander.
- **Partager** poste l'adresse actuelle dans le chat (un message ordinaire du joueur).
- **Mémoire** : signets et dernière adresse dans la mémoire de l'application sur l'appareil (`useAppMemory`).
- **Liens du chat** : un clic sur un lien d'un message ouvre un petit menu — « Ouvrir dans le navigateur intégré »
  (ouvre l'application sur cette adresse) ou « Ouvrir dans un nouvel onglet » — au clavier aussi. Un clic avec Ctrl,
  Maj ou le bouton du milieu garde le comportement du navigateur.
- **Low Tide retiré** : l'activité « Jeux web » (son module serveur, sa scène, ses réglages de l'onglet Partie, la
  tuile du sélecteur, `/activity low-tide`), le choix `{ activity: 'lowtide' }`, `ACTIVITY_NAMES.lowtide`,
  `RoomState.web`, l'événement `web`, l'intention `web:set`, les étapes e2e ; une migration
  (`0010_remove_lowtide_activity`) remet au Chat un salon resté sur Low Tide et efface `rules.web`.

## Impact

- Specs : nouvelle capacité `browser-app` ; `web-integration` (ses trois exigences retirées) ; `personal-apps`
  (le Navigateur prêt) ; `chat-activity` (« Liens dans les messages » : le choix à l'ouverture) ; `game-panels` (« Tiroir
  droit » sans intégration) ; `external-services` (le repli du Navigateur au lieu de Low Tide). Mentions corrigées sur
  place, sans changer de règle : `update-chat-commands` (`chat-activity` : plus de « Jeux web »), `define-game-concept`
  (`chat-activity`, Liste des joueurs hors jeu), `add-mentions` (`chat-activity`), `refactor-architecture`
  (`code-architecture` : la page lue par `DOMParser`), `openspec/config.yaml`.
- `apps/extension` : `optional_permissions: ['webNavigation']` dans le manifeste (Chrome et Firefox).
- `packages/shared` : `protocol/web.ts` supprimé, `protocol/room.ts`, l'instantané des exports et des schémas.
- `apps/server` : `activities/web/` supprimé, migration `0010`, tests.
- `apps/web` : `features/browser/` (l'application), `features/web/` supprimé, la scène, l'onglet Partie, le
  sélecteur d'activités, `/activity` ; `design/` : `RichText` (`onLink`), `FloatingMenu`, `Floating` (`fit`).
- `tests/e2e` : `run` sans Low Tide ; une étape du Navigateur (pages de test servies par le harnais, sans réseau).

## Questions ouvertes

- Les signets sont dans la mémoire de l'application : fermer le Navigateur (ou sa fermeture automatique après une
  semaine, `feat/apps-commands`) les efface, ce que dit la confirmation. Faut-il les garder au-delà de la fermeture ?
- Une page `http` ne s'affiche pas quand le panneau est ouvert sur une page `https` (le navigateur bloque le contenu
  mixte) : seul « Ouvrir dans un nouvel onglet » reste. Acceptable ?
- L'aperçu d'un lien (sa carte, sous le message) garde l'ouverture dans un nouvel onglet ; seul le lien du texte
  propose le choix. Faut-il le choix sur la carte aussi ?
- Sous Firefox, le suivi (et donc la détection du refus) n'a pas pu être vérifié automatiquement : à vérifier à la
  main (`design.md`, décision 4).
