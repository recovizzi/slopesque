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
- Aucun changement du protocole (`packages/shared`), du serveur ni de l'extension : le compte se fait dans le client,
  à partir des messages déjà reçus.

## Questions ouvertes

- « Pas de notification quand l'activité du salon n'est pas le Chat » (tâche EXT-001) : confirmé le 2026-11-28 comme
  une règle de la future bulle de l'icône, panneau fermé, tranchée avec elle (réglage à part ou règle fixe). Elle ne
  s'applique pas aux pastilles du panneau, qui n'existent que hors de l'activité Chat ; l'appliquer les ferait
  disparaître toujours.
- Le réglage par défaut : « Complètes » (la pastille se voit sans rien régler).

## Décisions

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
- `tests/e2e` : une étape `run/unread.mjs` dans la suite `run`.
- Change `refactor-architecture` (`ui-library`, « Pastille de compteur ») : le scénario du tiroir renvoie à ce
  changement au lieu d'EXT-001 ; un scénario pour l'onglet Chat.
