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
  compte des messages arrivés depuis la fermeture ; rouvrir le tiroir, ou passer à l'activité Chat, la vide.
- **Réglage** (onglet Extension, gardé sur l'appareil avec le thème) : notifications « Désactivées », « Uniquement
  les mentions », « Complètes » (par défaut). Seul « Complètes » montre la pastille tant que les mentions n'existent
  pas.
- Aucun changement du protocole (`packages/shared`), du serveur ni de l'extension : le compte se fait dans le client,
  à partir des messages déjà reçus.

## Questions ouvertes

- « Pas de notification quand l'activité du salon n'est pas le Chat » (tâche EXT-001) : lu ici comme une règle de la
  bulle de l'icône, panneau fermé, tranchée avec elle (réglage à part ou règle fixe). Elle ne s'applique pas à la
  pastille du tiroir, qui n'existe que hors de l'activité Chat ; l'appliquer la ferait disparaître toujours.
- Le tiroir ouvert sur un autre onglet que le Chat (Classement, Joueurs, Palmarès) vaut « vu » : l'onglet Chat
  pourrait porter la même pastille (`Tabs` l'accepte) ; non demandé.
- Le réglage par défaut : « Complètes » (la pastille se voit sans rien régler).

## Impact

- `apps/web` : `lib/unread.ts` (+ tests), `lib/device.ts` (le réglage), `app/hooks.ts` (`useUnreadChat`),
  `app/App.tsx` et `app/Header.tsx` (la pastille), `app/settings/ExtensionTab.tsx` (le réglage),
  `design/primitives/Counter.tsx` (« 9+ » lu dans `lib/unread.ts`).
- `tests/e2e` : une étape `run/unread.mjs` dans la suite `run`.
- Change `refactor-architecture` (`ui-library`, « Pastille de compteur ») : le scénario du tiroir renvoie à ce
  changement au lieu d'EXT-001.
