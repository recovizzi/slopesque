## Why

Pendant un jeu, le chat vit dans le tiroir de gauche ; un joueur qui le ferme (place pour la table, panneau étroit)
ne sait plus si les autres écrivent. L'utilisateur demande (2026-11-27, tâche EXT-001) que le bouton qui rouvre le
tiroir porte la même bulle que la future bulle de l'icône de l'extension : le nombre de messages de joueurs arrivés
depuis la fermeture. Sous-tâche EXT-001.1, validée le 2026-11-28 ; la bulle de l'icône (service worker) et la bulle
bleue des mentions (après CHAT-001) restent pour la suite d'EXT-001.

## What Changes

- **Règle de comptage** : une fonction pure (`apps/web/src/lib/unread.ts`), sans DOM ni React, qui compte les messages
  de joueurs non vus (auteur ≠ moi ; ni ligne système, ni vote, ni sondage, ni crédit social) après le dernier
  message vu, et qui écrit le compte (« 9+ » au-delà de 9) et son libellé (« 3 nouveaux messages »). La future bulle
  de l'icône la reprendra telle quelle.
- **Pastille du tiroir** : le bouton de l'en-tête qui rouvre le tiroir de gauche porte la pièce `Counter` de la
  bibliothèque (déjà là : rien à 0, « 9+ », ton rouge `danger` ou bleu `accent`, libellé accessible), rouge, avec le
  compte des messages non lus, tant que le tiroir est fermé.
- **Pastille de l'onglet Chat** (décision de l'utilisateur, 2026-11-28) : le tiroir ouvert sur un autre onglet que le
  Chat (Joueurs, Classement, Palmarès) ne montre pas les messages non plus ; l'onglet Chat du tiroir porte alors le
  compte (`Tabs` accepte un `Counter` par onglet), et le bouton de l'en-tête n'en porte aucun : un seul endroit à la
  fois. « Vu » devient : l'activité Chat, ou le tiroir ouvert ET son onglet Chat choisi ; passer à l'onglet Chat vide
  le compte.
- **Aucune pastille pendant l'activité Chat** : le chat y est la scène et ne peut pas être mis de côté.
- **Réglage** (onglet Extension, gardé sur l'appareil avec le thème) : notifications « Désactivées », « Uniquement
  les mentions », « Complètes » (par défaut). Seul « Complètes » montre la pastille tant que les mentions n'existent
  pas, au bouton comme à l'onglet Chat.
- Le tiroir : aucun changement du protocole, du serveur ni de l'extension ; le compte se fait dans le client, à partir
  des messages déjà reçus.
- **Bulle de l'icône** (tâche 2.1 ; l'utilisateur, 2026-11-29 : « à la manière du bouton du volet de gauche, sur
  l'icône de l'extension une notification avec dans un angle […] un rond rouge avec un compteur de messages reçus
  jusqu'à 9+ ») : la bulle native du navigateur (`action.setBadgeText`), rouge, « 1 » à « 9+ », panneau fermé. Le
  service worker se réveille par une alarme toutes les minutes (permission `alarms`) et demande au serveur le compte
  depuis le dernier message vu (`POST /api/unread`, nouvelle route HTTP, le code dans le corps) ; le panneau ouvert et
  visible écrit ce « vu » (`slp-seen`), ce qui vide la bulle. La règle de comptage passe dans `packages/shared`
  (`@slopesque/shared/unread`, sans import : le service worker l'embarque seule), avec le ton (rouge, bleu pour la
  mention à venir) ; `apps/web/src/lib/unread.ts` la réexporte et garde ce qui n'est qu'au panneau.

## Questions ouvertes

- « Pas de notification quand l'activité du salon n'est pas le Chat » : tranchée pour la bulle de l'icône (décision
  ci-dessous), à confirmer par l'utilisateur ; un réglage à part (« muet pendant un jeu ») resterait possible.
- Le réglage par défaut : « Complètes » (la pastille se voit sans rien régler).

## Décisions

- **La bulle de l'icône compte quelle que soit l'activité** (2026-11-29, tâche 2.1, à confirmer) : la clause « pas de
  notification quand l'activité du salon n'est pas le Chat » (tâche EXT-001, 2026-11-24) ne s'applique pas. Les mots
  les plus récents de l'utilisateur décrivent la bulle « à la manière du bouton du volet de gauche », qui compte
  justement pendant les jeux (il n'existe que hors de l'activité Chat) ; appliquer la clause rendrait l'icône muette
  dans les moments mêmes où ce bouton compte, et un joueur qui a fermé le panneau ne sait pas quelle activité tourne.
  Les messages comptés restent ceux des joueurs (ni lignes du salon ni résultats de commande), donc un jeu n'ajoute pas
  de bruit à la bulle. Si l'utilisateur veut la clause, elle deviendra un réglage, avec l'activité dans la réponse du
  serveur.
- **Le panneau ouvert vaut « vu » pour l'icône** : la bulle de l'icône sert quand le panneau est fermé ; ouvert, la
  pastille du tiroir prend le relais. Le « vu » de l'icône n'est écrit que le panneau visible et entré dans son salon.
- **Une alarme d'une minute plutôt qu'une connexion** : un service worker ne garde pas de WebSocket (arrêté après
  ~30 s de repos), et une connexion par navigateur ouvert toute la journée pèserait sur le serveur ; une question d'une
  requête indexée par minute et par navigateur, limitée et gardée 20 s, suffit à « voir d'un coup d'œil ». Chrome
  accepte 30 s au plus court (1 min avant Chrome 120) ; une minute vaut pour Chrome et Firefox.
- **Le tiroir ouvert sur un autre onglet** (2026-11-28, l'utilisateur) : il ne vaut plus « vu » ; le compte va sur
  l'onglet Chat. Le bouton de l'en-tête ne le porte pas en même temps : tiroir ouvert, l'onglet Chat est à côté des
  messages et un clic dessus les montre, alors qu'un clic sur le bouton fermerait le tiroir ; deux pastilles pour un
  même compte seraient redondantes. Fermer le tiroir remet le compte sur le bouton.

## Impact

- `apps/web` : `lib/unread.ts` (+ tests : le compte, « vu » et l'endroit de la pastille), `lib/device.ts` (le
  réglage), `app/hooks.ts` (`useUnreadChat`), `app/App.tsx`, `app/Header.tsx` et `app/LeftDrawer.tsx` (les deux
  pastilles), `app/settings/ExtensionTab.tsx` (le réglage), `design/primitives/Counter.tsx` (« 9+ » lu dans
  `lib/unread.ts`), `design/composites/Tabs.tsx` (un onglet compté se lit « Chat, 2 nouveaux messages », même quand
  son nom est caché).
- `tests/e2e` : une étape `run/unread.mjs` dans la suite `run` ; la bulle de l'icône : `run/icon-badge.mjs`.
- Bulle de l'icône : `packages/shared` (`unread.ts` : la règle, le ton, « 9+ » ; `protocol/unread.ts` : la requête ;
  `LIMITS.unread` / `unreadIp`), `apps/server/src/unread/` (route, limites, cache ; `test/unread.test.ts`),
  `apps/extension/src/unread.js` (alarme, bulle) et `tools/build.mjs` (permission `alarms`), `apps/web`
  (`lib/icon-seen.ts`, `useIconSeen` dans `app/hooks.ts`).
- Change `refactor-architecture` (`ui-library`, « Pastille de compteur ») : le scénario du tiroir renvoie à ce
  changement au lieu d'EXT-001 ; un scénario pour l'onglet Chat.
