## MODIFIED Requirements

### Requirement: Commandes du chat
Un message qui commence par « / » MUST être une **commande**, pas un message envoyé à tous. Taper « / » MUST afficher
la liste des commandes **qui servent ici** avec ce qu'elles font, au-dessus du champ (flèches et Entrée pour choisir ;
une commande écrite en entier part avec Entrée). Une commande qui ne peut pas aboutir MUST l'expliquer sous le chat, à
moi seul ; une commande inconnue MUST le dire, avec la liste des commandes qui servent ici. Les commandes :
- **/activity** (ou /activité) : ouvre une fenêtre avec tous les types d'activité, chacun avec une **petite image**
  simple et claire et une ligne d'explication (l'activité en cours marquée). Pour ceux qui en ont, un deuxième choix
  MUST donner le **format exact** : Demi-disque → Rayon libre ou Amphithéâtre ; Cartes → Trou du cul, Tarot, Texas
  Hold'em, Coinche, chacun avec son **nombre de joueurs** à choisir à côté de lui (3 à 8 au Trou du cul, 4 ou 5 au
  Tarot, 2 à 8 au Texas Hold'em ; 4 à la Coinche, sans choix ; le réglage de la table choisi d'abord ; des robots
  complètent les places libres) ; Jeux web → Low Tide. Les jeux MUST avoir tous la **même largeur**, leurs nombres de
  joueurs alignés dans une colonne à part, le libellé « Joueurs » **au-dessus** des nombres (pour laisser sa largeur à la
  description du jeu) ; dans une fenêtre étroite les nombres passent sous le jeu, le libellé à leur gauche, à 360 px sans
  débordement. L'hôte MUST lancer l'activité choisie tout de suite, avec ce
  nombre ; un autre joueur MUST la proposer au **vote**, qui porte le nombre et le dit sur sa carte (« propose de
  passer à Tarot à 5 ») — le joueur règle ainsi le jeu sans passer par l'onglet Partie de l'hôte.
  Dans la fenêtre, l'activité en cours et, parmi ses formats, le format en cours (le jeu de la table, le mode du
  Demi-disque, Low Tide) MUST être marqués « en cours » (un texte, lu aussi par un lecteur d'écran). Le jeu en cours
  MUST rester choisissable avec un autre nombre de joueurs (le Tarot à 4 pendant un Tarot à 5 : à la donne suivante
  si une donne est en cours) ; le même choix avec les mêmes réglages, qui ne changerait rien, MUST être grisé avec sa
  raison (« En cours à 5 joueurs : choisis un autre nombre pour changer. », « En cours : rien à changer. ») ; écrit en
  commande, une note le dit (« Déjà en cours : Tarot à 5. ») et le serveur le refuse de même.
  Écrite avec sa suite, elle MUST agir sans fenêtre : `/activity chat`, `/activity roulette`,
  `/activity cartes tarot 5` (ou `cartes holdem 4`, `poker 6`), `/activity cartes coinche` (un seul nombre de
  joueurs), `/activity demi-disque amphitheatre` (accents, majuscules et tirets indifférents) ; une activité sans son
  format (`/activity cartes`) ouvre la fenêtre sur ses formats. Un jeu de cartes qui a **plusieurs nombres de
  joueurs**, écrit **sans nombre** (`/activity cartes tarot`, `/activity poker`), MUST ouvrir la fenêtre sur ce jeu :
  la liste des jeux, sa ligne marquée et son choix du nombre de joueurs en focus (le réglage de la table choisi
  d'abord) — le nombre n'est jamais pris en silence. `/activity menu` MUST ouvrir la fenêtre, comme `/activity`
  seule, avec les mêmes droits.
- **/apps** (ou /applis, /applications) : ouvre le lanceur d'applications, exactement comme la bulle « Applis » de
  l'en-tête (`/apps menu` de même, « menu » en première suggestion). Écrite avec le nom d'une application,
  `/apps sondage` (accents, majuscules et tirets indifférents ; le nom vient du registre des applications, une
  nouvelle application est donc écrite sans rien ajouter à la commande), elle MUST ouvrir cette application, la
  ramener à gauche des bulles si elle l'est déjà, comme un clic du lanceur (avec sa confirmation à la 6e). Une
  application « Bientôt » MUST être dite (« Dessin arrive bientôt : pas encore ouvrable. ») et non ouverte ; un nom
  inconnu MUST le dire. La commande sert partout et n'envoie rien au serveur (voir `add-personal-apps`).
- **/hote** : prendre la place d'un hôte absent (voir « Rôle d'hôte » dans game-session).
- **/credit-social** (ou /credit-score) : changer le crédit social d'un joueur (voir « Crédit social ») ; écrite avec sa
  suite, `/credit-social Léa +100` (ou `+ 100`, `-20`) MUST l'appliquer sans fenêtre, un nom seul ouvre la fenêtre sur
  ce joueur.
- **/kick** (ou /kick Léa) : faire quitter la table au joueur qui la fait attendre (voir card-games).
- **/effet** : un effet visuel chez tous (voir « Effets visuels »).

Il n'y a pas de commande **/aide** : l'aide est la liste « / » et la note d'une commande inconnue.

Une commande qui **ne sert pas dans le contexte présent** MUST n'être **ni proposée** (ni dans la liste « / », ni sa
suite, ni dans la note d'une commande inconnue) **ni acceptée** : écrite en entier et envoyée, elle MUST être refusée
sous le chat, à moi seul, avec sa raison, sans rien envoyer ; le serveur garde ses propres refus. Les règles, celles du
serveur lues dans l'état du salon :
- **/activity** : sert toujours à l'hôte ; à un autre joueur, sauf pendant un vote en cours (« Un vote est déjà en
  cours dans le chat : attends sa fin. »).
- **/hote** : sert quand je ne suis pas l'hôte et que l'hôte est absent depuis 5 min ou plus, a quitté le salon, ou
  que le salon n'en a pas ; sinon « Tu es déjà l'hôte. », « L'hôte est là : tu pourras prendre sa place s'il est
  absent depuis 5 min. » ou « L'hôte est absent depuis 2 min : tu pourras prendre sa place dans 3 min. ».
- **/credit-social** : sert quand un autre joueur est dans le salon ; sinon « /credit-social sert avec un autre
  joueur : tu es seul dans le salon. ».
- **/kick** : sert pendant une donne de cartes, quand le tour d'un joueur dure depuis 30 s, sans vote en cours ; sinon
  « /kick ne sert que pendant une partie de cartes. », « Personne ne fait attendre la table : /kick vise le joueur
  dont le tour dure depuis 30 s. » ou la note du vote en cours.
- **/effet** : sert toujours.

Pendant qu'une commande s'écrit, la liste au-dessus du champ MUST proposer la suite possible (les activités puis leurs
formats et leurs nombres de joueurs ; les joueurs puis des valeurs) ; Tab ou Entrée prend la proposition, Entrée envoie
une commande complète. La suite de `/activity` MUST proposer d'abord **« menu »** : la prendre (clic, Entrée ou Tab)
ouvre aussitôt la fenêtre des activités et vide le champ, sans deuxième Entrée. Une proposition garde le nom de la
commande tel qu'il est tapé.

#### Scenario: Passer au Tarot à 5 sans être l'hôte
- **WHEN** j'écris /activity, je choisis Cartes, règle le Tarot sur 5 puis choisis le Tarot
- **THEN** la fenêtre se ferme et un vote « Toi propose de passer à Tarot à 5 » s'ouvre dans le chat ; accepté, la
  table du Tarot a 5 places

#### Scenario: L'hôte change d'activité
- **WHEN** l'hôte écrit /activity et choisit Roulette
- **THEN** la Roulette commence tout de suite, sans vote

#### Scenario: Commande écrite en entier
- **WHEN** l'hôte écrit « /activity carte tarot 5 » puis Entrée
- **THEN** le Tarot à 5 commence, sans fenêtre

#### Scenario: Un jeu sans son nombre de joueurs
- **WHEN** j'écris « /activity poker » puis Entrée
- **THEN** la fenêtre s'ouvre sur les jeux de cartes, la ligne du Texas Hold'em marquée, son nombre de joueurs en
  focus ; rien n'est envoyé avant que je choisisse le jeu

#### Scenario: Un jeu à un seul nombre
- **WHEN** l'hôte écrit « /activity coinche » puis Entrée
- **THEN** la Coinche commence, sans fenêtre

#### Scenario: Les jeux alignés
- **WHEN** j'ouvre /activity cartes, à la largeur habituelle puis à 360 px
- **THEN** les quatre jeux ont la même largeur, leurs nombres de joueurs dans une colonne à part, « Joueurs » au-dessus des
  nombres ; à 360 px, les nombres passent sous chaque jeu, « Joueurs » à leur gauche, sans débordement

#### Scenario: Le jeu en cours, d'autres réglages
- **WHEN** la table joue au Tarot à 5 et j'ouvre /activity cartes
- **THEN** le Tarot est marqué « en cours » ; à 5 il est grisé avec « En cours à 5 joueurs : choisis un autre nombre
  pour changer. » ; réglé sur 4, il se choisit

#### Scenario: Le même choix écrit
- **WHEN** la table joue au Tarot à 5 et j'écris « /activity cartes tarot 5 » puis Entrée
- **THEN** sous le chat, à moi seul : « Déjà en cours : Tarot à 5. » ; rien n'est envoyé ; « /activity cartes tarot »
  ouvre la fenêtre sur le Tarot, où 5 est grisé et 4 se choisit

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

#### Scenario: Une commande hors de son contexte
- **WHEN** le salon est à la Roulette et j'écris « /k »
- **THEN** la liste ne propose pas /kick ; si j'écris « /kick » puis Entrée, sous le chat, à moi seul : « /kick ne sert
  que pendant une partie de cartes. » ; rien n'est envoyé

#### Scenario: L'hôte ne voit pas /hote
- **WHEN** l'hôte écrit « / »
- **THEN** la liste ne propose pas /hote ; écrite en entier, elle répond « Tu es déjà l'hôte. »

#### Scenario: Une commande inconnue
- **WHEN** dans un salon au Chat dont Hugo est l'hôte, présent, j'écris « /nimporte » puis Entrée
- **THEN** sous le chat, à moi seul : « Commande inconnue : /nimporte. Commandes : /activity, /credit-social,
  /effet. » ; rien n'est envoyé
