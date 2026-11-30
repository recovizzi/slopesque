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

**Second tour (décisions de l'utilisateur du 2026-11-30)** :

- **Les réglages du jeu dans la fenêtre** : `/activity cartes` (ou Cartes dans la fenêtre) montre chaque jeu avec son
  **nombre de joueurs** à choisir (3 à 8 au Trou du cul, 4 ou 5 au Tarot, 2 à 8 au Texas Hold'em ; 4 à la Coinche, sans
  choix), le réglage de la table proposé d'abord. Un joueur qui propose un jeu choisit donc aussi ses réglages, sans
  passer par l'onglet Partie de l'hôte. Les droits ne changent pas : l'hôte applique tout de suite, un autre joueur
  lance un vote qui porte le nombre de joueurs, et la carte du vote le dit (« propose de passer à Tarot à 5 »). Le
  choix d'activité porte ce nombre pour tous les jeux (`players`, qui remplace `tarotPlayers`), et la commande écrite
  aussi (`/activity cartes holdem 4`). Les autres réglages de la table (robots, distribution, règles du Hold'em, points
  de la Coinche) restent ceux de Partie : ils ne font pas partie du choix d'une activité.
- **Le jeu en cours marqué** : dans la fenêtre, le jeu de la table (et le mode du Demi-disque, Low Tide) porte
  « en cours » comme l'activité en cours ; il **reste choisissable avec d'autres réglages** (le Tarot à 4 pendant un
  Tarot à 5). Le même choix avec les mêmes réglages est **grisé avec sa raison** (« En cours à 5 joueurs : choisis un
  autre nombre pour changer. ») plutôt que de ne rien faire en silence ; écrit en commande, il est refusé par une note,
  et le serveur le refuse aussi (« Déjà en cours : Tarot à 5. »).
- **Une commande ne sert que là où elle sert** : chaque commande dit quand elle ne sert pas (`when`, d'après les
  règles du serveur) ; elle n'est alors ni proposée (liste « / », suite, note « Commande inconnue ») ni acceptée :
  écrite en entier et envoyée, une note donne la raison (« /kick ne sert que pendant une partie de cartes. »), rien
  n'est envoyé ; le serveur garde ses propres refus. La règle de chaque commande est dans la spec « Commandes du
  chat ». Pas de commande `/aide`.

**Troisième tour (retours de l'utilisateur du 2026-11-30)** :

- **Un jeu sans son nombre de joueurs** : `/activity cartes tarot`, `/activity poker` (un jeu qui a plusieurs nombres,
  écrit sans nombre) ouvrent la fenêtre sur ce jeu, son nombre de joueurs à choisir, au lieu de garder en silence celui
  de la table ; avec un nombre, ou pour la Coinche (un seul), la commande agit tout de suite.
- **Les jeux alignés dans la fenêtre** : tous de la même largeur, leurs nombres de joueurs dans une colonne à part
  (sous le jeu dans une fenêtre étroite).

## Capabilities

### New Capabilities

Aucune.

### Modified Capabilities

- `chat-activity` (de `define-game-concept`) : « Commandes du chat » — « menu » en première suggestion de `/activity` ;
  second tour : le nombre de joueurs dans la fenêtre et le vote, le jeu en cours marqué, la règle de contexte de chaque
  commande.
- `card-games` (de `define-game-concept`) : « Activité Cartes et liste des jeux » — « Cartes » sans jeu reprend le jeu
  de la table, gardé avec le salon ; un jeu choisi avec son nombre de joueurs.
- `code-architecture` (de `refactor-architecture`) : nouvelle exigence « Commandes du chat déclarées une fois » ;
  second tour : `when` pour toute commande qui ne sert pas partout, le contexte lu par `when`, `suggest` et `read`.

## Questions ouvertes

- **`/activity cartes` reprendre directement le jeu de la table ?** Gardé : il ouvre la fenêtre sur les jeux (spec
  « Commandes du chat », comme `/activity demi-disque` sur ses formats), avec désormais le nombre de joueurs de chacun
  (second tour) ; seule la liste « Activité » de Partie, suivie de la liste « Jeu », garde le format.
- ~~**Marquer le jeu de la table dans la fenêtre**~~ : tranché le 2026-11-30 (second tour) : marqué « en cours »,
  choisissable avec d'autres réglages.
- ~~**Une commande `/aide`**~~ : tranché le 2026-11-30 : pas de `/aide`.
- ~~**Une commande réservée dans la liste « / »**~~ : tranché le 2026-11-30 : masquée hors de son contexte et refusée
  par une note (`when`, pour chaque commande).
- **`/activity cartes tarot` sans nombre** : garde le nombre de places de la table (`players: null`), et la carte d'un
  vote dit alors « Tarot » sans nombre ; la fenêtre et les suggestions donnent toujours un nombre. À rouvrir si
  l'utilisateur veut que la commande écrite sans nombre ouvre la fenêtre sur ce jeu.
- **Les autres réglages de la table dans la fenêtre** (robots, distribution, règles du Hold'em, points de la
  Coinche) : laissés à Partie (réglages de la table, pas du choix d'une activité) ; à rouvrir si un joueur doit pouvoir
  les proposer au vote.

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
- Second tour : protocole (toujours `PROTOCOL_VERSION` 2, rien de publié depuis 0.1.0 ; empreintes mises à jour exprès)
  — le choix de Cartes porte `players` (le nombre de joueurs du jeu, ou `null` : celui de la table) pour chaque jeu, à
  la place de `tarotPlayers` ; `CardsTableView.round` (une donne ou une partie se joue : `/kick` le lit). Données : la
  migration `0007` réécrit `rooms.rules.activity` (`tarotPlayers` → `players`). `packages/shared` : `hostStays` (le
  refus de `/hote`, déplacé du serveur pour servir aux deux côtés), `sameChoice` (le même choix que l'activité jouée).
  `apps/server` : `ActivitySwitch.choose` (le même choix refusé), `CardsActivity` (le nombre de joueurs choisi, le
  libellé « Trou du cul à 6 »), `askKick` (texte). `apps/web` : `features/chat/commands/` (le contexte, `when` de
  chaque commande), `features/activity-picker/` (le nombre de joueurs, « en cours »), `useDraft` (la liste filtrée).
  `tests/e2e` : `run/commands.mjs`, `run/cards.mjs`.
