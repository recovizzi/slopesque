## Why

Les services du serveur s'abonnent aux évènements les uns des autres par `Listeners` (la table de cartes qui attend
un salon, les Paquets qui attendent la suppression ou la modification d'un paquet, la sortie d'un joueur). Aujourd'hui
l'erreur d'un écouteur remonte à celui qui a provoqué l'évènement et les écouteurs suivants ne le reçoivent jamais :
un écouteur qui plante peut laisser une table ou un paquet dans un état incohérent. Décision de l'utilisateur
(2026-12-09, ARCH-004, A4-27) : isoler chaque écouteur maintenant.

## What Changes

- **Changement de comportement** : `Listeners.call` attrape l'erreur de chaque écouteur, la journalise (quel
  groupe d'écouteurs, quel écouteur ; le groupe nomme l'évènement) et appelle quand même les suivants. L'appelant ne reçoit plus
  l'erreur d'un écouteur.
- Chaque groupe d'écouteurs porte un nom (pour le journal).

## Impact

- Spec : `code-architecture` (« Noyau des salons sans activité »).
- Code : `apps/server/src/listeners.ts` et ses quatre usages ; test `test/core/listeners.test.ts`.
