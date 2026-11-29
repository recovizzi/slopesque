## Why

Pendant un jeu, le chat vit dans le tiroir de gauche ; un joueur qui le ferme (place pour la table, panneau étroit)
ne sait plus si les autres écrivent. L'utilisateur demande (2026-11-27, tâche EXT-001) que le bouton qui rouvre le
tiroir porte la même bulle que la future bulle de l'icône de l'extension : le nombre de messages de joueurs arrivés
depuis la fermeture. Sous-tâche EXT-001.1, validée le 2026-11-28 ; la bulle de l'icône (service worker, tâche 2.1)
et la couleur bleue des mentions (tâche 2.2, après CHAT-001) suivent.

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
  les mentions », « Hors jeux (mentions pendant un jeu) » (tâche 2.2), « Complètes » (par défaut), le même aux trois
  endroits (le bouton, l'onglet Chat, l'icône).
- Le tiroir : aucun changement du protocole, du serveur ni de l'extension ; le compte se fait dans le client, à partir
  des messages déjà reçus.
- **Bulle de l'icône** (tâche 2.1 ; l'utilisateur, 2026-11-29 : « à la manière du bouton du volet de gauche, sur
  l'icône de l'extension une notification avec dans un angle […] un rond rouge avec un compteur de messages reçus
  jusqu'à 9+ ») : la bulle native du navigateur (`action.setBadgeText`), rouge, « 1 » à « 9+ », panneau fermé. Le
  service worker se réveille par une alarme toutes les 30 s (permission `alarms`) et demande au serveur le compte
  depuis le dernier message vu (`POST /api/unread`, nouvelle route HTTP, le code dans le corps) ; le panneau ouvert et
  visible écrit ce « vu » (`slp-seen`), ce qui vide la bulle. La règle de comptage passe dans `packages/shared`
  (`@slopesque/shared/unread`, sans import : le service worker l'embarque seule), avec le ton (rouge, bleu pour la
  mention à venir) ; `apps/web/src/lib/unread.ts` la réexporte et garde ce qui n'est qu'au panneau.
- **Les mentions en bleu** (tâche 2.2 ; l'utilisateur, 2026-11-29 : « si dans les messages non ouverts il y a une
  mention de l'utilisateur alors ce dernier aura une couleur bleue, le tout doit fonctionner en fonction du paramètre
  en dropdown sur les notifications ») : les deux pastilles du panneau et la bulle de l'icône passent au bleu (jeton
  `--accent`) dès qu'un message non lu me mentionne (CHAT-001). La règle partagée compte, parmi les messages non lus,
  ceux qui me mentionnent (`unreadTally` ; `mentionsMe` passe de `apps/web/src/lib/mentions.ts` à
  `packages/shared/src/mentions.ts`, pour le serveur aussi), puis donne nombre, ton et libellé selon le réglage
  (`unreadBadge`) :
  - « Complètes » : tous les messages non lus, bleus si l'un d'eux me mentionne, rouges sinon ;
  - « Uniquement les mentions » : le nombre de messages qui me mentionnent, en bleu ; rien sans mention ;
  - « Hors jeux » (l'utilisateur, 2026-11-29 : « un entre-deux ») : comme « Complètes » pendant l'activité Chat, comme
    « Uniquement les mentions » pendant un jeu ou toute autre activité ;
  - « Désactivées » : rien.

  Le libellé accessible le dit : « 3 nouveaux messages, dont une mention », « 1 nouvelle mention ». La réponse de
  `POST /api/unread` devient `{ count, mentions, inGame }` : `mentions` au plus 10, `inGame` quand l'activité actuelle
  du salon n'est pas le Chat ; le service worker applique la règle au réglage de l'appareil. La compatibilité avec
  l'extension 0.1.0 (publiée pour l'essai) n'est plus demandée (l'utilisateur, 2026-11-29 ; protocole 2 :
  `update-protocol-v2`) : aucun champ gardé pour elle.

## Questions ouvertes

Aucune. Le réglage par défaut reste « Complètes » (la pastille se voit sans rien régler) ; une valeur inconnue ou
ancienne du réglage gardé sur l'appareil vaut « Complètes ».

## Décisions

- **« Hors jeux » remplace la clause « pas de notification quand l'activité du salon n'est pas le Chat »** (tâche
  EXT-001, 2026-11-24 ; l'utilisateur, 2026-11-29, tâche 2.2) : cette clause ambiguë n'est pas une règle ; qui ne veut
  pas être dérangé pendant une partie choisit « Hors jeux », et une mention le joint encore. L'activité lue est
  l'activité actuelle du salon (celle que le serveur garde dans les règles du salon), pas celle du moment où le message
  est arrivé : la bulle dit ce qui attend le joueur maintenant.
- **« Uniquement les mentions » compte les mentions** (recommandé, confirmé par l'utilisateur le 2026-11-29) : le
  nombre de messages non lus qui me mentionnent, et non tous les messages non lus dès qu'une mention s'y trouve. Qui
  choisit ce réglage dit que le reste ne l'intéresse pas ; un « 7 » bleu pour une mention parmi six bavardages lui
  ferait chercher sept choses, quand « 1 » dit exactement ce qui l'attend. Sous « Complètes », le nombre reste celui de
  tous les messages, et le bleu dit qu'une mention s'y trouve.
- **Le serveur prend les mentions d'abord** : la requête limitée à 10 lignes les trie en tête (puis par id) ; sans
  cela, une mention venue après dix messages ordinaires serait hors de la limite et « Uniquement les mentions » ne la
  verrait pas. Le tri lit tous les messages du salon depuis le dernier vu (gardés 30 jours au plus), sur l'index du
  salon ; seule la liste `data.mentions` de chaque ligne est renvoyée au serveur, le compte reste celui de la règle
  partagée. La réponse gardée 10 s l'est par compte (ses mentions), salon et dernier vu.
- **La bulle de l'icône compte quelle que soit l'activité** (2026-11-29, tâche 2.1, confirmé par l'utilisateur le
  2026-11-29, sauf sous « Hors jeux ») : la clause « pas de notification quand l'activité du salon n'est pas le Chat »
  (tâche EXT-001, 2026-11-24) ne s'applique pas telle quelle. Les mots
  les plus récents de l'utilisateur décrivent la bulle « à la manière du bouton du volet de gauche », qui compte
  justement pendant les jeux (il n'existe que hors de l'activité Chat) ; appliquer la clause rendrait l'icône muette
  dans les moments mêmes où ce bouton compte, et un joueur qui a fermé le panneau ne sait pas quelle activité tourne.
  Les messages comptés restent ceux des joueurs (ni lignes du salon ni résultats de commande), donc un jeu n'ajoute pas
  de bruit à la bulle. La clause est devenue le réglage « Hors jeux », avec l'activité dans la réponse du serveur.
- **Le panneau ouvert vaut « vu » pour l'icône** : la bulle de l'icône sert quand le panneau est fermé ; ouvert, la
  pastille du tiroir prend le relais. Le « vu » de l'icône n'est écrit que le panneau visible et entré dans son salon.
- **Une alarme de 30 s plutôt qu'une connexion** : un service worker ne garde pas de WebSocket (arrêté après
  ~30 s de repos), et une connexion par navigateur ouvert toute la journée pèserait sur le serveur ; une question d'une
  requête indexée toutes les 30 s par navigateur, limitée et gardée 10 s, suffit à « voir d'un coup d'œil ». Chrome
  accepte 30 s au plus court (1 min avant Chrome 120) ; 30 s plutôt qu'une minute à la demande de l'utilisateur
  (2026-11-29 : la bulle doit réagir vite, le bleu d'une mention compris).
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
- Mentions en bleu et « Hors jeux » (2.2) : `packages/shared` (`mentions.ts` : `mentionsMe` ; `unread.ts` :
  `unreadTally`, `unreadBadge`, `notifyMode` ; `protocol/unread.ts` : `UnreadAnswer`), `apps/server/src/unread/`
  (mentions et activité, `test/unread.test.ts`), `apps/extension/src/unread.js` (bleu, réglage), `apps/web`
  (`useUnreadChat`, `Header`, `LeftDrawer`, `ExtensionTab` ; `lib/mentions.ts` supprimé), `tests/e2e/run/unread.mjs`
  et `run/icon-badge.mjs`.
- Bulle de l'icône : `packages/shared` (`unread.ts` : la règle, le ton, « 9+ » ; `protocol/unread.ts` : la requête ;
  `LIMITS.unread` / `unreadIp`), `apps/server/src/unread/` (route, limites, cache ; `test/unread.test.ts`),
  `apps/extension/src/unread.js` (alarme, bulle) et `tools/build.mjs` (permission `alarms`), `apps/web`
  (`lib/icon-seen.ts`, `useIconSeen` dans `app/hooks.ts`).
- Change `refactor-architecture` (`ui-library`, « Pastille de compteur ») : le scénario du tiroir renvoie à ce
  changement au lieu d'EXT-001 ; un scénario pour l'onglet Chat.
