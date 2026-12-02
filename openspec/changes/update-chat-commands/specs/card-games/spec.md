## MODIFIED Requirements

### Requirement: Activité Cartes et liste des jeux
L'hôte MUST pouvoir choisir l'activité « Cartes », puis, dans Paramètres → Partie, le **jeu** parmi une liste : le
**Trou du cul** (aussi appelé Président) d'abord, puis le **Tarot**, le **Texas Hold'em** et la **Coinche**, et d'autres
ensuite. Un jeu pas encore prêt MUST apparaître dans la liste, marqué « bientôt », sans pouvoir être choisi. Les
jeux de cartes MUST donner des points au classement du salon, comme le Demi-disque.

« Cartes » choisi **sans jeu** (la liste « Activité » de Paramètres → Partie) MUST reprendre **le jeu de la table** :
le dernier jeu choisi dans le salon (le Tarot avec ses places), le Trou du cul pour un salon qui n'en a jamais choisi —
comme le Demi-disque y garde son mode. Le jeu de la table MUST être gardé avec le salon : après un redémarrage du
serveur, la table montre le jeu gardé, pas le Trou du cul. Un jeu **nommé** — la fenêtre `/activity` et ses
commandes (`/activity cartes tarot 5`, `/activity coinche`), la liste « Jeu », « Distribuer », un vote accepté — MUST
être celui joué ; `/activity cartes` ouvre la fenêtre sur les jeux, et un jeu à plusieurs nombres de joueurs écrit
sans nombre (`/activity cartes tarot`, `/activity poker`) l'ouvre sur ce jeu, son nombre à choisir.

Un jeu choisi **avec son nombre de joueurs** (la fenêtre `/activity`, qui en donne toujours un, `/activity cartes
tarot 5`, un vote accepté qui le portait) MUST fixer le nombre de places de ce jeu comme le réglage « Joueurs » de
Partie : tout de suite hors d'une donne, à la donne (ou la partie) suivante pendant une donne de ce jeu. Tout joueur
peut ainsi choisir ou proposer un jeu et son nombre de joueurs ; les autres réglages de la table restent à l'hôte,
dans Partie.

#### Scenario: Le nombre de joueurs choisi avec le jeu
- **WHEN** Hugo, qui n'est pas l'hôte, propose le Texas Hold'em à 4 depuis la fenêtre `/activity`, et le vote est
  accepté
- **THEN** la ligne du chat dit « Texas Hold'em à 4 », la table a 4 places, et Partie montre 4 joueurs

#### Scenario: Choisir le jeu
- **WHEN** l'hôte ouvre Paramètres → Partie avec l'activité Cartes
- **THEN** la liste Jeu propose Trou du cul, Tarot, Texas Hold'em et Coinche

#### Scenario: Revenir aux Cartes
- **WHEN** la table jouait au Texas Hold'em, l'hôte passe à la Roulette puis choisit « Cartes » dans la liste « Activité »
- **THEN** la table du Texas Hold'em revient, pas celle du Trou du cul

#### Scenario: Premier choix des Cartes
- **WHEN** l'hôte d'un nouveau salon choisit « Cartes » dans la liste « Activité »
- **THEN** la table du Trou du cul s'ouvre

#### Scenario: Le jeu gardé après un redémarrage
- **WHEN** le serveur redémarre pendant que le salon est à la Roulette, après une partie de Coinche
- **THEN** « Cartes » dans la liste « Activité » ramène la Coinche ; et si le salon était aux Cartes, la table montre la
  Coinche dès le retour des joueurs
