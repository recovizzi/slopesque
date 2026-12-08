## Why

Le lecteur YouTube des aperçus du chat affiche « Video player configuration error — Erreur 153 » au lieu de la vidéo
(tâche CHAT-005), alors que YouTube marche dans le Navigateur. L'utilisateur veut la vidéo **dans la bulle du message**,
qu'elle marche **sans compte Google** (le joueur n'est pas forcément connecté), que l'on vérifie notre usage de
`youtube-nocookie.com` (et qu'on le remplace s'il ne peut pas marcher), et que le son **continue** quand le tiroir du
chat se ferme ou que le message sort de la vue, **pilotable depuis le lecteur de l'en-tête** (SON-001).

## Cause (prouvée)

YouTube exige depuis 2025 que l'intégrateur s'identifie par l'en-tête HTTP `Referer` (« Required Minimum
Functionality », API Client Identity) ; sans lui, le lecteur refuse de jouer (code de débogage
`embedder.identity.missing.referrer`, « Erreur 153 »). Le panneau est une page `chrome-extension://` (`moz-extension://`
sous Firefox) : **le navigateur n'envoie aucun `Referer` depuis une page d'extension**, quelle que soit la
`referrerPolicy` du cadre. Mesuré dans un vrai Chromium avec l'extension construite, sans compte (`tests/e2e/spike/
youtube-embed.mjs`, au commit `0508ae0`) :

| Cadre du lecteur | `Referer` envoyé | Résultat |
|---|---|---|
| `youtube-nocookie.com/embed` dans une page de l'extension | aucun | Erreur 153 |
| `youtube.com/embed` dans une page de l'extension | aucun | Erreur 153 |
| idem avec `origin=` (paramètre de l'API IFrame) | aucun | Erreur 153 |
| idem avec une règle DNR qui pose un `Referer` | posé par la règle | lit |
| le lecteur dans une page web (le nôtre), elle-même dans l'extension | l'origine de cette page | lit |
| une page web ordinaire (témoin) | l'origine de la page | lit |

Notre usage de `youtube-nocookie.com` est correct (la forme documentée `/embed/<id>`) : l'erreur vient de l'absence de
`Referer`, pas du domaine ; `youtube.com` échoue de même. Signé dans YouTube, l'erreur disparaît (constat d'autres
développeurs d'extensions) : sans compte, il faut un vrai `Referer`.

## What Changes

- [server] Une **page du lecteur** servie par notre serveur, `/embed/youtube/<id>` (l'identifiant vérifié) : elle met le
  lecteur YouTube (`youtube-nocookie.com`, par l'API IFrame officielle) dans une page web à notre origine, qui envoie
  donc son `Referer` ; elle relaie l'état du lecteur au panneau et prend ses commandes (lecture, pause, volume) par
  `postMessage`. Rien sur une adresse dans le dépôt : l'adresse est celle du serveur que le panneau utilise déjà.
- [shared] Le protocole de l'aperçu : `embed` (une adresse de lecteur) devient `youtube` (l'identifiant de la vidéo,
  vérifié par le serveur ; `null` pour les autres aperçus). Les aperçus déjà gardés (message, cache d'une semaine) sont
  relus depuis leur lien : les anciens messages jouent aussi.
- [web] Le lecteur du chat **survit au message** : un seul lecteur à la fois, tenu hors de la liste ; il s'affiche
  dans la bulle quand elle est là et continue, caché, quand elle n'y est plus (tiroir fermé, onglet Classement,
  chat passé de la scène au tiroir, messages rechargés) ; il revient dans la bulle sans recharger quand on la revoit
  (`moveBefore`). Une **source de son** « Chat · YouTube » (titre de la vidéo) : lecture, pause, volume général.
  Un bouton « Fermer la vidéo » rend la vignette et retire la source.
- [extension] Rien : le cadre du panneau délègue déjà `autoplay` et `encrypted-media` ; aucune permission.

## Choix par défaut (à confirmer par l'utilisateur)

- Le bouton **« Fermer la vidéo »** dans la bulle (sans lui, une vidéo en pause resterait dans « Ce qui joue » tant
  qu'on reste dans le salon).
- Le lecteur se **ferme** quand on quitte le salon, quand une autre vidéo du chat est lancée (une seule à la fois,
  comme avant), ou quand son message disparaît.
- **Volume général** sans l'accès à tous les sites : le volume du lecteur YouTube suit le général (son propre curseur
  le change jusqu'au prochain réglage du général). Avec l'accès, le volume reste virtuel (`page × général`) comme pour
  le Navigateur.

## Impact

- Spécifications : `chat-activity` (Aperçu des liens), `sound` (une source pour le lecteur du chat).
- Code : `apps/server/src/external` (page du lecteur), `packages/shared` (protocole), `apps/web/src/features/chat`
  (lecteur tenu hors du message, source de son), `tests/e2e/run` (une étape).
- Confidentialité : YouTube voit l'adresse de notre serveur comme page d'intégration, comme pour tout site qui intègre
  une vidéo ; `youtube-nocookie.com` est gardé (aucun cookie avant la lecture). Notre serveur voit l'identifiant de la
  vidéo, qu'il connaît déjà (il a lu l'aperçu).
