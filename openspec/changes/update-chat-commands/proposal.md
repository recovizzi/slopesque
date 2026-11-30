## Why

L'utilisateur (2026-11-30, tâche CHAT-004) : « fais une vérification sur [le choix d'activité] pour vérifier s'il y a
une cohérence ; aussi revois la commande de chat pour ajouter en première proposition /activité menu pour montrer le
menu des activités par défaut si on souhaite éviter de taper la commande complète, et le système de commande doit être
optimisé pour être évolutif et maintenable car des commandes pourraient être ajoutées, supprimées ou modifiées au cours
des développements. »

L'audit des chemins qui choisissent une activité (`design.md`, décision 1) trouve deux incohérences pour « Cartes » :
- la liste « Activité » de l'hôte (Paramètres → Partie) envoie toujours le Trou du cul, alors que le Demi-disque y
  garde son mode (`mode: null`) : une table qui jouait au Hold'em repasse au Trou du cul ;
- au chargement d'un salon (premier joueur après un redémarrage du serveur), la table prend toujours le Trou du cul,
  même quand l'activité gardée est le Hold'em : la table montre un jeu, l'activité en dit un autre jusqu'à la donne.

Les commandes, elles, sont écrites en cinq listes à tenir ensemble : la liste « / » (`lib/emoji.ts`), les noms et
alias (`features/chat/commands.ts`), les suggestions et la complétion (`lib/commands.ts`, chacune avec ses propres
tests de noms), l'exécution (`useSend.ts`) et la liste de la note « Commande inconnue ».

## What Changes

- **« Cartes » sans jeu reprend le jeu de la table** : le dernier jeu choisi (`CardsView.game`), le Trou du cul pour
  une table qui n'en a jamais choisi. Le jeu de la table est gardé avec le salon (`rules.cardGame`) et relu au
  chargement (sinon celui de l'activité gardée, sinon le Trou du cul). Un jeu nommé — la fenêtre `/activity`,
  `/activity cartes tarot`, la liste « Jeu » de Partie, « Distribuer », un vote — reste celui joué ; `/activity cartes`
  ouvre toujours la fenêtre sur les jeux.
- **`/activity menu`** : taper `/activity ` (ou `/activité `) propose d'abord « menu », qui ouvre la fenêtre des
  activités dès qu'on le prend (clic, Entrée ou Tab) — la même que `/activity` seule, avec les mêmes droits : l'hôte
  change l'activité tout de suite, un autre joueur la propose au vote, rien pendant un vote en cours.
- **Un registre des commandes** (`apps/web/src/features/chat/commands/`) : chaque commande déclarée une fois (code,
  noms, aide, quand elle sert, suggestions de sa suite, lecture de sa suite et ce qu'elle fait) ; la liste « / », les
  suggestions, la complétion, la note « Commande inconnue » et l'exécution en dérivent. La règle pour ajouter une
  commande : spec `code-architecture`, « Commandes du chat déclarées une fois ».
- **Rien d'autre ne change pour les joueurs**, sauf deux harmonisations : une suggestion garde le nom de la commande
  tel qu'il est tapé (`/activité ca` → `/activité cartes`, comme `/effets` et `/credit` le faisaient déjà) ; la note
  « Commande inconnue » liste les commandes dans l'ordre de la liste « / ».

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `chat-activity` (de `define-game-concept`) : « Commandes du chat » — « menu » en première suggestion de `/activity`.
- `card-games` (de `define-game-concept`) : « Activité Cartes et liste des jeux » — « Cartes » sans jeu reprend le jeu
  de la table, gardé avec le salon.
- `code-architecture` (de `refactor-architecture`) : nouvelle exigence « Commandes du chat déclarées une fois ».

## Questions ouvertes

- **`/activity cartes` reprendre directement le jeu de la table ?** Gardé : il ouvre la fenêtre sur les jeux (spec
  « Commandes du chat », comme `/activity demi-disque` sur ses formats) ; seule la liste « Activité » de Partie, suivie
  de la liste « Jeu », garde le format. À rouvrir si l'utilisateur veut qu'un nom d'activité seul agisse partout.
- **Marquer le jeu de la table dans la fenêtre** (« en cours » sur le jeu de Cartes joué) : pas demandé.
- **Une commande `/aide`** : l'aide est la liste « / » (chaque commande et ce qu'elle fait) et la note d'une commande
  inconnue ; une commande de plus serait un choix de produit.
- **Une commande réservée dans la liste « / »** (masquée ou grisée hors de son contexte, `/kick` hors d'une partie de
  cartes) : le registre sait le dire (`when`), aucune commande ne s'en sert ; le serveur refuse toujours avec sa raison.

## Impact

- `apps/web` : `features/chat/commands/` (nouveau : le registre, une commande ou une famille par fichier, leurs tests)
  remplace `features/chat/commands.ts`, `lib/commands.ts` et la liste `COMMANDS` de `lib/emoji.ts` ;
  `features/chat/composer/useDraft.ts`, `useSend.ts` (un seul exécutant) ; `ChatModals.tsx` ;
  `app/settings/GameTab.tsx` (« Cartes » : le jeu de la table) ; `lib/emoji.ts` (`Suggestion.run`).
- `apps/server` : `activities/cards/table.service.ts` (le jeu de la table au chargement), `cards.activity.ts` (le jeu
  gardé) ; tests `test/cards/` et `test/cards.test.ts`.
- Protocole : inchangé (`PROTOCOL_VERSION` 2, aucun schéma touché). Données : une clé de plus dans `rooms.rules`
  (`cardGame`, jsonb), absente des salons existants (lue alors depuis l'activité gardée) : aucune migration.
- `tests/e2e` : `run/commands.mjs` (« menu » en premier, la fenêtre ouverte) ; `run/cards.mjs` ou la suite `cards`
  (« Cartes » de la liste « Activité » après un autre jeu).
- `update-protocol-v2` (décision 9) : « le choix « Activité » de l'hôte envoie le premier » corrigé en place.
