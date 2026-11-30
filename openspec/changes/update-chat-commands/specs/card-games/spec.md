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
commandes (`/activity cartes tarot`, `/activity poker`), la liste « Jeu », « Distribuer », un vote accepté — MUST être
celui joué ; `/activity cartes` ouvre la fenêtre sur les jeux.

#### Scenario: Choisir le jeu
- **WHEN** l'hôte ouvre Paramètres → Partie avec l'activité Cartes
- **THEN** la liste Jeu propose Trou du cul, Tarot, Texas Hold'em et Coinche

#### Scenario: Revenir aux Cartes
- **WHEN** la table jouait au Texas Hold'em, l'hôte passe au Sondage puis choisit « Cartes » dans la liste « Activité »
- **THEN** la table du Texas Hold'em revient, pas celle du Trou du cul

#### Scenario: Premier choix des Cartes
- **WHEN** l'hôte d'un nouveau salon choisit « Cartes » dans la liste « Activité »
- **THEN** la table du Trou du cul s'ouvre

#### Scenario: Le jeu gardé après un redémarrage
- **WHEN** le serveur redémarre pendant que le salon est au Sondage, après une partie de Coinche
- **THEN** « Cartes » dans la liste « Activité » ramène la Coinche ; et si le salon était aux Cartes, la table montre la
  Coinche dès le retour des joueurs
