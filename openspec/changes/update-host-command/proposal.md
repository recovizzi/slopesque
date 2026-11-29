## Why

`/hote` ouvre aujourd'hui un vote quand l'hôte est là, et la ligne du chat qui suit une reprise dit « Ana devient
l'hôte : Hugo n'était plus là depuis 6 min ». L'utilisateur décide (2026-11-28) que `/hote` sert seulement à prendre
la place d'un hôte absent depuis 5 min : sinon, le joueur qui l'a tapée est seul informé, avec la condition et le temps
qui reste, et rien n'est écrit dans le chat ; réussie, elle laisse une seule ligne courte.

## What Changes

- **Condition remplie** (l'hôte absent depuis 5 min ou plus, ou parti du salon) : le rôle passe au demandeur tout de
  suite ; le chat dit seulement « Ana a pris la place d'hôte du salon. » (remplace « … n'était plus là depuis N min »).
- **Condition non remplie** : plus de vote. La commande est refusée, à moi seul, sous le champ (la note du chat, comme
  toute commande qui échoue), rien dans le chat :
  - l'hôte est là : « L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min. »
  - l'hôte est absent depuis moins de 5 min : « L'hôte est absent depuis 2 min : tu pourras prendre sa place dans
    3 min. »
  - « Tu es déjà l'hôte. » ne change pas.
- **Où le texte s'écrit** : le serveur écrit le refus (une erreur de la réponse à `host:ask`, que tout client affiche
  déjà) ; la durée d'absence s'y écrit avec la règle arrondie de l'infobulle d'absence (`formatAway`, change
  `add-away-duration`), déplacée de `apps/web/src/lib/away.ts` vers `packages/shared` pour servir aux deux côtés sans
  la recopier (`lib/away.ts` la réexporte pour `design/`, qui ne lit que des types de `packages/shared`). Le temps qui reste s'arrondit vers le haut (jamais revenir trop tôt).
- **Protocole** : `host:ask` répond `{ ok: true, value: 'already' | 'taken' }` ou `{ ok: false, error }` ; la valeur
  `'vote'` n'est plus renvoyée. D'abord gardée dans le type pour l'extension 0.1.0 publiée (qui affichait déjà `error`
  dans la note), elle en est retirée, avec le type de vote `'host'` des moteurs, depuis que la compatibilité avec
  0.1.0 est levée (2026-11-29, `update-protocol-v2`).
- L'infobulle de l'icône d'absence de l'hôte (5 min et plus) dit « /hote donne le rôle d'hôte » (sans « sans vote ») ;
  l'aide de la commande dans la liste « / » : « prendre la place de l'hôte (absent depuis 5 min) ».
- Les anciens messages de vote d'hôte (`kind: 'host'`) restent lisibles dans l'historique (leur carte se lit par son
  libellé et son résultat, jusqu'à la purge des 30 jours) ; aucun n'est plus lancé.

## Questions ouvertes

- Un joueur qui veut le rôle alors que l'hôte est là n'a plus de recours en jeu : il le demande à l'hôte (qui le donne
  depuis la liste des joueurs). Un vote pour destituer un hôte présent n'est pas demandé ; à rouvrir si besoin.
- Moins d'une minute d'absence s'écrit « 1 min » (la règle de `formatAway` ne dit jamais « 0 ») : « absent depuis
  1 min : … dans 5 min » juste après le départ de l'hôte.

## Impact

- Spec `game-session` : « Rôle d'hôte » et « Présence des joueurs » modifiées ; spec `chat-activity` : « Votes dans
  le chat » (plus de vote lancé par /hote).
- `apps/server` : `rooms/room-host.service.ts` (plus de vote, `hostStays`), `rooms/votes.service.ts` (commentaire),
  tests `test/core/host-credit.test.ts` et `test/votes.test.ts`.
- `packages/shared` : `away.ts` (`formatAway`, déplacé) et son test ; un nom exporté de plus dans l'instantané des
  exports (`formatAway`, une fonction pure) ; intentions, schémas, constantes et version du protocole inchangés (le
  type de la réponse de `host:ask` et `VoteKind` nettoyés ensuite par `update-protocol-v2`).
- `apps/web` : `lib/away.ts` (réexport), `design/game/Presence.tsx` (infobulle), `lib/emoji.ts` (aide de /hote), `useSend.ts`
  (commentaire).
- Change `add-away-duration` : sa règle (`formatAway`) vit désormais dans `packages/shared` ; son « hors périmètre »
  (le message serveur de `/hote` en minutes) est levé ici.
- `tests/e2e` : `run/commands.mjs` (/hote refusé à B pendant que A, l'hôte, est là ; A donne le rôle ; un vote accepté
  par /activity). La reprise réussie n'est pas couverte de bout en bout (il faudrait 5 vraies minutes d'absence côté
  serveur) : elle l'est par les tests serveur.
