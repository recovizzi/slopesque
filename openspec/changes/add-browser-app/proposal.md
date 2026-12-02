## Why

Le mode applications (`add-personal-apps`) annonçait un **Navigateur** « Bientôt ». L'utilisateur l'a décrit le
2026-12-01 : ouvrir un site par son adresse dans l'application et y naviguer, sous son seul contrôle, à côté du salon.
Il remplace l'essai **Low Tide** (une page web externe imposée à tout le salon comme activité de groupe), dont
l'adresse, un tunnel ngrok, ne répond plus : Low Tide est retiré complètement, et avec lui l'activité « Jeux web »,
qui n'existait que pour lui. Un lien partagé dans le chat peut désormais s'ouvrir dans ce navigateur intégré.

## What Changes

- **Application Navigateur** (prête dans le registre) : une barre — pastille `http` (grise) / `https` (verte), champ
  d'adresse, Recharger, Partager, Signet — au-dessus du site, affiché dans un cadre ; on y navigue normalement.
- **Précédent et Suivant** : deux chevrons à gauche du champ, grisés au bout, dans la pile propre au Navigateur (les
  adresses qu'il ouvre et, avec le suivi, les pages où le site va) ; une page rouverte est rechargée ; l'historique de
  l'onglet n'est jamais touché.
- **Signets en suggestions** : au focus du champ, les signets s'affichent sous lui, filtrés à la frappe, chacun avec
  sa ✕ ; une suggestion ne s'applique que par **Tab** (elle remplit le champ) ou un **clic** (elle s'ouvre) ; **Entrée**
  ouvre ce qui est écrit, jamais une suggestion.
- **Recherche Google** : un texte qui n'est pas une adresse lance une recherche Google de ce texte dans le Navigateur
  (`igu=1` : Google accepte alors d'être affiché dans un cadre, même sans l'affichage forcé).
- **Adresses `http`** : ouvertes d'abord en `https` ; en cas d'échec, l'adresse `http` ; si les deux échouent, la carte
  d'erreur avec « Ouvrir dans un nouvel onglet ».
- **Fond par défaut** quand aucun site n'est ouvert : l'icône de l'application dans sa couleur sur un halo doux, une
  ligne d'aide et les signets à ouvrir d'un clic.
- **Site qui refuse le cadre** (`X-Frame-Options`, CSP `frame-ancestors`) : une erreur de compatibilité remplace le
  cadre, avec « Ouvrir dans un nouvel onglet » et « Afficher quand même ». De même une page `http` sur une page
  `https` (contenu mixte bloqué par le navigateur : accepté, aucun contournement) et un site injoignable.
- **Affichage forcé** (adopté le 2026-12-02 après un essai mesuré) : avec l'accès à tous les sites, une règle de
  session `declarativeNetRequest`, limitée à l'onglet du panneau, aux cadres que l'extension ouvre et au temps où
  l'application est ouverte, retire `X-Frame-Options` et la CSP du site affiché ; une page refusée après un lien suivi
  dans le site est rouverte une fois par l'application. L'accès est demandé **à part du suivi**, par sa propre vignette
  flottante (« Fermer » / « Autoriser tous les sites »), au premier refus du cadre ou juste après la réponse à la
  demande du suivi ; « Afficher quand même » le redemande.
- **Suivi de navigation** : la permission `webNavigation`, **facultative** (`optional_permissions`, aucun
  avertissement à l'installation), demandée seule au premier usage depuis un geste. Elle suit l'adresse pendant la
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
- `apps/extension` : `optional_permissions: ['webNavigation']` et `permissions: [… 'declarativeNetRequestWithHostAccess']`
  (sans avertissement ; n'agit qu'avec l'accès à tous les sites, facultatif) dans le manifeste (Chrome et Firefox) ;
  le service worker retire la règle d'un onglet fermé (`frame-rules.js`).
- `apps/web` `lib/ext.ts` : désactiver « Rester ouvert sur toutes les pages » garde l'accès à tous les sites accordé
  depuis le Navigateur.
- `packages/shared` : `protocol/web.ts` supprimé, `protocol/room.ts`, l'instantané des exports et des schémas.
- `apps/server` : `activities/web/` supprimé, migration `0010`, tests.
- `apps/web` : `features/browser/` (l'application), `features/web/` supprimé, la scène, l'onglet Partie, le
  sélecteur d'activités, `/activity` ; `design/` : `RichText` (`onLink`), `FloatingMenu`, `Floating` (`fit`).
- `tests/e2e` : `run` sans Low Tide ; une étape du Navigateur (pages de test servies par le harnais, sans réseau).

## Questions ouvertes

Précédent et Suivant : les choix de la décision 14 (`design.md`) sont validés par l'utilisateur (2026-12-02) —
la pile gardée dans la mémoire de l'application (retrouvée au panneau rouvert, effacée à la fermeture, manuelle ou
après une semaine, 50 pages au plus), Alt+← / Alt+→ hors du champ d'adresse, boutons grisés qui gardent le focus.

- Sous Firefox, le suivi (et donc la détection du refus) et l'affichage forcé n'ont pas pu être vérifiés
  automatiquement : à vérifier à la main (`design.md`, décision 4).
- Les connexions gardées dans le cadre (observé par l'utilisateur dans Chrome) : à vérifier sous Firefox (`design.md`,
  décision 4).

Vérifié à la main par l'utilisateur dans Chrome (2026-12-02) : les sites auparavant refusés, YouTube (un plantage
parfois, réglé en rechargeant), les deux demandes d'autorisation, Précédent et Suivant, la recherche Google (aucun
captcha reçu ; s'il apparaît un jour, à traiter alors).
