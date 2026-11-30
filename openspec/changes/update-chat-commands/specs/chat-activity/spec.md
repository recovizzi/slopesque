## MODIFIED Requirements

### Requirement: Commandes du chat
Un message qui commence par « / » MUST être une **commande**, pas un message envoyé à tous. Taper « / » MUST afficher
la liste des commandes avec ce qu'elles font, au-dessus du champ (flèches et Entrée pour choisir ; une commande écrite
en entier part avec Entrée). Une commande qui ne peut pas aboutir MUST l'expliquer sous le chat, à moi seul ; une
commande inconnue MUST le dire, avec la liste des commandes. Les commandes :
- **/activity** (ou /activité) : ouvre une fenêtre avec tous les types d'activité, chacun avec une **petite image**
  simple et claire et une ligne d'explication (l'activité en cours marquée). Pour ceux qui en ont, un deuxième choix
  MUST donner le **format exact** : Demi-disque → Rayon libre ou Amphithéâtre ; Cartes → Trou du cul, Tarot, Texas
  Hold'em, Coinche (le nombre de joueurs se règle ensuite dans Partie : 3 à 8 au Trou du cul, 4 ou 5 au Tarot ; des
  robots complètent les places libres) ; Jeux web → Low Tide. L'hôte MUST lancer l'activité choisie tout de suite ;
  un autre joueur MUST la proposer au **vote**.
  Écrite avec sa suite, elle MUST agir sans fenêtre : `/activity chat`, `/activity sondage`,
  `/activity cartes tarot` (ou `cartes tarot 5`), `/activity demi-disque amphitheatre` (accents, majuscules et tirets
  indifférents) ; une activité sans son format (`/activity cartes`) ouvre la fenêtre sur ses formats.
  `/activity menu` MUST ouvrir la fenêtre, comme `/activity` seule, avec les mêmes droits.
- **/hote** : demander le rôle d'hôte (voir « Rôle d'hôte » dans game-session).
- **/credit-social** (ou /credit-score) : changer le crédit social d'un joueur (voir « Crédit social ») ; écrite avec sa
  suite, `/credit-social Léa +100` (ou `+ 100`, `-20`) MUST l'appliquer sans fenêtre, un nom seul ouvre la fenêtre sur
  ce joueur.
- **/kick** (ou /kick Léa) : faire quitter la table au joueur qui la fait attendre (voir card-games).
- **/effet** : un effet visuel chez tous (voir « Effets visuels »).

Pendant qu'une commande s'écrit, la liste au-dessus du champ MUST proposer la suite possible (les activités puis leurs
formats ; les joueurs puis des valeurs) ; Tab ou Entrée prend la proposition, Entrée envoie une commande complète. La
suite de `/activity` MUST proposer d'abord **« menu »** : la prendre (clic, Entrée ou Tab) ouvre aussitôt la fenêtre des
activités et vide le champ, sans deuxième Entrée. Une proposition garde le nom de la commande tel qu'il est tapé.

#### Scenario: Passer au Tarot à 5 sans être l'hôte
- **WHEN** j'écris /activity, je choisis Cartes puis Tarot à 5
- **THEN** la fenêtre se ferme et un vote « Toi propose de passer à Tarot à 5 » s'ouvre dans le chat

#### Scenario: L'hôte change d'activité
- **WHEN** l'hôte écrit /activity et choisit Roulette
- **THEN** la Roulette commence tout de suite, sans vote

#### Scenario: Commande écrite en entier
- **WHEN** l'hôte écrit « /activity carte tarot » puis Entrée
- **THEN** le Tarot commence, sans fenêtre

#### Scenario: Complétion
- **WHEN** j'écris « /credit-social hu »
- **THEN** la liste propose « Hugo » ; je le prends, elle propose +10, +50, +100, -10, -50

#### Scenario: Le menu des activités en premier
- **WHEN** j'écris « /activity » suivi d'une espace
- **THEN** la liste propose d'abord « menu », puis les activités ; Entrée ouvre la fenêtre des activités et vide le
  champ

#### Scenario: Le menu sans être l'hôte
- **WHEN** un joueur qui n'est pas l'hôte prend « menu » et choisit la Roulette
- **THEN** la fenêtre dit que son choix sera proposé au vote, et un vote s'ouvre dans le chat

#### Scenario: Une commande inconnue
- **WHEN** j'écris « /nimporte » puis Entrée
- **THEN** sous le chat, à moi seul : « Commande inconnue : /nimporte. Commandes : /activity, /hote, /credit-social,
  /kick, /effet. » ; rien n'est envoyé
