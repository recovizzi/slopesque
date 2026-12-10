## ADDED Requirements

### Requirement: Les registres des activités et des jeux de cartes de l'interface
Côté interface, une activité SHALL être déclarée une fois, dans son dossier (`features/<activité>/activity.tsx`), par le
contrat `ActivityDef` (`apps/web/src/app/activity.ts`) : sa scène, son icône, son image et ses mots dans la fenêtre et
la commande `/activity`, ses formats, son choix sans format, et pour Partie son aide, son titre, les réglages de l'hôte
et les lignes lues par les autres, et pour la bulle du Salon, au besoin, son nom (`label`) et son tour (`myTurn`) ; une
ligne du registre `app/activities.ts` la liste. Un jeu de cartes SHALL l'être de même dans son dossier
(`features/cards/<jeu>/game.tsx`), par le contrat `CardGameUi` (`features/cards/game.ts`, la moitié « interface » du
`CardGame` du serveur) : sa table tirée des props communes de la scène, ses règles, ses pas dans la file des vues et son
propre état de file, ses mots ; une ligne de `features/cards/games.ts` le liste. La coque (`app/`, hors la page `?kit`,
les listes de feuilles de style et le registre) MUST ne nommer aucune activité que le chat — l'activité par défaut du
salon, qu'elle montre elle-même — ni aucun jeu ; la bulle du Salon (`features/apps/room-info.ts`) MUST de même ne nommer
aucune activité ni aucun jeu ; la table de cartes commune (`features/cards/`, hors le dossier de chaque jeu et le
registre) MUST ne nommer aucun jeu. Le contrôle 16 de `apps/web/scripts/check-source.mjs` (`registry-boundaries.mjs`) le
vérifie, les clés lues dans le protocole.

#### Scenario: Ajouter une activité, côté interface
- **WHEN** un développeur ajoute une activité
- **THEN** il écrit son dossier `features/<activité>/` avec son `activity.tsx` et ajoute une ligne à
  `app/activities.ts` ; ni la scène, ni le tiroir de gauche, ni Partie, ni la fenêtre ou la commande `/activity`,
  ni la bulle du Salon ne changent

#### Scenario: Ajouter un jeu de cartes, côté interface
- **WHEN** un développeur ajoute un cinquième jeu de cartes
- **THEN** il écrit son dossier `features/cards/<jeu>/` avec son `game.tsx` et ajoute une ligne à
  `features/cards/games.ts` ; ni `CardsStage`, ni la file des vues, ni ses vols, ni l'avant-donne, ni Partie ne changent

#### Scenario: Le garde-fou
- **WHEN** un fichier de la coque importe le dossier d'une activité, ou écrit le nom d'un jeu dans une chaîne
- **THEN** `pnpm --filter @slopesque/web lint` échoue en nommant le fichier, la ligne et le registre à lire
