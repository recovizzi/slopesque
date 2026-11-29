## ADDED Requirements

### Requirement: Mentionner un joueur
Un joueur SHALL pouvoir mentionner un membre du salon dans un message (texte seul, ou texte d'une image, d'un sticker
ou d'un GIF). Taper « @ » au début du champ, ou après un espace ou un signe, MUST ouvrir la liste des suggestions
(celle des emoji et des commandes) avec les membres du salon par leur pseudo **actuel** — leur photo ou leur lettre,
le pseudo dans leur couleur —, moi et les membres sans pseudo exclus : d'abord ceux dont le pseudo commence par ce
qui suit « @ », puis ceux qui le contiennent, sans tenir compte des accents ni de la casse ; ↑ ↓ choisit, Entrée ou
Tab écrit « @Pseudo » suivi d'une espace, Échap ferme la liste, un clic prend un membre. Le texte du message MUST
garder « @Pseudo » lisible tel qu'écrit à l'envoi ; le message MUST porter en plus la liste des mentions (le membre
visé par son identifiant de membre — celui que le salon reçoit déjà pour chaque joueur, jamais un code —, la place
et la longueur de « @Pseudo » dans le texte), au plus 10. Chaque « @Pseudo » d'un membre, seul (ni dans une adresse
comme `lea@exemple.fr`, ni début d'un mot plus long), le plus long pseudo d'abord, MUST valoir mention, choisi dans
la liste ou tapé à la main ; un membre choisi dans la liste MUST l'emporter sur un homonyme.

#### Scenario: Choisir un joueur
- **WHEN** Léa tape « salut @hu » dans le champ, que la liste montre « @Hugo » et qu'elle appuie sur Tab puis envoie
- **THEN** le champ a montré « salut @Hugo » et le message part avec la mention de Hugo à la place 6

#### Scenario: Pas une adresse
- **WHEN** Léa envoie « écris à hugo@exemple.fr »
- **THEN** le message ne porte aucune mention

#### Scenario: Deux homonymes
- **WHEN** deux joueurs s'appellent « Hugo » et que Léa choisit le second dans la liste
- **THEN** la mention vise le second

### Requirement: Mentions vérifiées par le serveur
Le serveur MUST vérifier chaque mention reçue avant de garder le message : l'identifiant MUST être celui d'un membre
du salon (un joueur qui a quitté le salon en reste membre), sinon le message MUST être refusé (« Ce joueur n'est pas
dans le salon. ») ; à la place annoncée MUST se lire « @ » et le pseudo actuel de ce membre, seul, sinon la mention
MUST être retirée et le message gardé ; le serveur MUST mesurer lui-même la longueur et MUST ramener à une les
mentions qui se chevauchent. Au-delà de 10 mentions, ou un identifiant mal formé, la demande MUST être refusée. Les
mentions gardées MUST être enregistrées avec le message et renvoyées avec lui (historique, reprise du chat), et MUST
NOT porter autre chose que l'identifiant de membre, la place et la longueur ; aucun code ni rien de son empreinte
n'est envoyé à un joueur. Une **modification** du message (`add-message-edit`) MUST revérifier de la même façon les
mentions de son nouveau texte, avec les membres et les pseudos du moment, et MUST remplacer la liste : un membre ajouté
est mentionné, un membre retiré ne l'est plus, et ce qui en dépend (la marque de la mention de moi, les citations) suit.

#### Scenario: Un identifiant inventé
- **WHEN** un client envoie « @Zoé » avec la mention d'un identifiant qui n'est membre d'aucun salon, ou d'un joueur
  d'un autre salon
- **THEN** le message est refusé : « Ce joueur n'est pas dans le salon. »

#### Scenario: Une place fausse
- **WHEN** un client envoie « bonjour @Hugo » avec la mention de Hugo à la place 0
- **THEN** le message part sans mention

#### Scenario: Une mention ajoutée par une modification
- **WHEN** Léa modifie « on joue ? » en « on joue @Hugo ? » dans les 5 minutes
- **THEN** le serveur vérifie la mention de Hugo et la garde ; chez Hugo, le message devient marqué comme le
  mentionnant

### Requirement: Affichage d'une mention
Une mention MUST s'afficher « @ » suivi du pseudo **actuel** du joueur mentionné, dans sa couleur, sur une teinte de
celle-ci (rendu par React, jamais en HTML) : après un renommage, le message ancien montre le nouveau pseudo. Un
joueur qui n'est plus membre du salon (compte supprimé) MUST s'afficher avec le pseudo écrit à l'envoi, grisé en
italique. Un message d'un autre joueur qui me mentionne MUST être marqué pour moi (le bleu des mentions, l'accent,
le long de son bord gauche et en fond), et la mention de moi plus appuyée. Une citation (au-dessus d'une réponse, dans
la bulle qui la montre entière, dans la barre de la réponse en cours au-dessus du champ) MUST montrer chaque mention
qu'elle contient avec le pseudo **actuel** du joueur, comme le message cité aujourd'hui, mais **sans sa couleur** ni
marque : le texte de la citation, de la même graisse et de la même couleur que le reste ; un joueur qui n'est plus
membre, le pseudo écrit à l'envoi, sans couleur non plus. Pour cela, le serveur MUST joindre à la citation qu'il
construit les mentions du message cité qui tiennent entières dans son texte coupé (200 caractères) — une mention
coupée est laissée en texte —, dans un champ de la citation (`{ id, at, len }[]`, vide quand il n'y en a pas) : la
citation suit le joueur même quand le message cité n'est plus chargé chez le client. Savoir si un message me mentionne SHALL
être une fonction pure, sans DOM ni réseau, pour les pastilles bleues à venir (EXT-001). Le chat gardé sur l'appareil
MUST garder les mentions.

#### Scenario: Hugo se renomme
- **WHEN** Léa a écrit « salut @Hugo » en mentionnant Hugo, puis Hugo prend le pseudo « Hugues »
- **THEN** chez Léa comme chez Hugo, le message montre « salut @Hugues », dans la couleur de Hugo

#### Scenario: Un renommage suivi jusque dans les citations
- **WHEN** Léa a écrit « salut @Hugo » en mentionnant Hugo, que Hugo y a répondu, puis que Hugo prend le pseudo
  « Hugues »
- **THEN** chez Léa comme chez Hugo, le message montre « salut @Hugues » dans la couleur de Hugo, et la citation au-dessus
  de la réponse montre « salut @Hugues » sans couleur, comme le reste de la citation

#### Scenario: La mention de moi
- **WHEN** Léa écrit « salut @Hugo » en mentionnant Hugo
- **THEN** chez Hugo, le message est marqué ; chez Léa, il ne l'est pas

#### Scenario: Un compte supprimé
- **WHEN** Hugo a mentionné « @Zoé » et que le compte de Zoé a été supprimé depuis
- **THEN** le message montre « @Zoé » grisé en italique

### Requirement: Mentions et extension publiée
Les mentions MUST NOT changer la version du protocole : le champ des mentions est facultatif dans les intentions et
rangé dans les données du message ; une extension qui ne les connaît pas MUST montrer le texte tel qu'écrit
(« @Hugo ») et MUST pouvoir envoyer un message sans mention comme avant.

#### Scenario: L'extension 0.1.0
- **WHEN** un joueur sur l'extension 0.1.0 reçoit « salut @Hugo » qui mentionne Hugo
- **THEN** il voit « salut @Hugo » en texte, sans erreur

### Requirement: Mentions spéciales @everyone et @activity
Un joueur SHALL pouvoir mentionner tout un groupe par deux mots réservés, écrits tels quels dans le texte : « @everyone »
vise **tous les membres du salon** ; « @activity » vise **les participants de l'activité en cours**, figés par le serveur
**au moment de l'envoi**. Les participants MUST être, d'après ce que sait le serveur à cet instant :
- **jeu de cartes** (Trou du cul, Tarot, Texas Hold'em, Coinche) : les joueurs **assis à la table** (une place tenue par
  un joueur, qu'il soit connecté ou non), ni les spectateurs ni les robots ;
- **toute autre activité** (Demi-disque, Sondage, Roulette, Low Tide et les autres intégrations, et le **chat** seul) :
  les membres **présents** — panneau ouvert et connecté, ou dans les 15 s de grâce d'un changement de page —, ceux que
  le salon montre présents ;
- dans les deux cas, **sans l'auteur** du message.

Taper « @ » MUST proposer en tête de la liste « @everyone » (avec l'aide « tout le salon ») puis « @activity » (« les
joueurs à la table » pendant un jeu de cartes, « les membres présents » sinon), avant les membres, filtrés comme eux par
ce qui suit « @ » ; « @activity » MUST NOT être proposé quand l'activité n'a aucun participant hormis moi. Un
« @everyone » ou un « @activity » tapé à la main, seul (ni dans une adresse ni début d'un mot plus long), MUST valoir
mention comme s'il était pris dans la liste ; ces deux mots MUST l'emporter sur un membre qui porterait ce pseudo.

Le serveur MUST vérifier chacune comme une mention de membre : à la place annoncée, « @everyone » ou « @activity »
seul, sinon la mention est retirée ; elles comptent dans les 10 mentions d'un message. Une mention « @activity » sans
aucun participant MUST être retirée (le texte reste). Le message MUST garder, avec ses mentions (le mot visé, la place
et la longueur), **une seule liste** des participants figés, d'au plus 50 identifiants de membres, quel que soit le
nombre de « @activity » ; une arrivée, un départ, une place prise ou quittée à la table après l'envoi MUST NOT changer
qui le message mentionne. « @everyone » ne garde aucune liste : il vise chaque membre du salon.

Un message d'un autre joueur MUST être marqué pour moi (comme une mention de moi, et pour les pastilles bleues) quand il
contient « @everyone », ou « @activity » et que je suis dans ses participants figés ; mon propre message ne me mentionne
jamais. Savoir si un message mentionne un membre SHALL être **une seule fonction pure** du paquet partagé, sans DOM ni
réseau, lue par le chat et par les pastilles. À l'affichage, « @everyone » et « @activity » MUST être surlignés comme
une mention, dans la couleur d'accent (jamais celle d'un joueur), plus appuyés quand ils me visent ; dans une citation,
en texte, sans couleur, comme les mentions de membres.

#### Scenario: @everyone
- **WHEN** Léa envoie « @everyone on joue ? » dans un salon où sont Hugo et Zoé (Zoé absente)
- **THEN** le message est marqué chez Hugo et chez Zoé, pas chez Léa ; « @everyone » est surligné dans la couleur
  d'accent

#### Scenario: @activity à une table de cartes
- **WHEN** pendant un Tarot où Léa et Hugo sont assis, avec trois robots, et que Zoé regarde, Léa envoie « @activity à
  vous »
- **THEN** le message est marqué chez Hugo, pas chez Zoé ; les participants gardés sont [Hugo]

#### Scenario: @activity figé à l'envoi
- **WHEN** Léa a envoyé « @activity » pendant un Demi-disque où Hugo était présent et Zoé absente, puis Hugo ferme son
  panneau et Zoé ouvre le sien
- **THEN** le message reste marqué chez Hugo et ne l'est pas chez Zoé

#### Scenario: @activity sans participant
- **WHEN** Léa, seule présente, tape « @ »
- **THEN** la liste propose « @everyone » mais pas « @activity » ; si elle envoie « @activity » tapé à la main, le
  message part sans cette mention

### Requirement: Une réponse à mon message me mentionne
Une réponse d'un autre joueur à l'un de mes messages MUST compter comme une mention de moi (décision de l'utilisateur,
2026-11-29 : quelqu'un me répond) : la même fonction pure qui dit si un message me mentionne (mentions de membre,
« @everyone », « @activity ») MUST répondre oui quand le message cité est le mien, et non pour ma propre réponse, une
réponse à un autre joueur ou à un message effacé. Le chat MUST la marquer comme un message qui me mentionne (le bleu
des mentions le long de son bord gauche et en fond), et les pastilles MUST la compter comme une mention
(`add-unread-badge`).

#### Scenario: Léa répond à Hugo
- **WHEN** Hugo a écrit « qui joue ? » et que Léa y répond « moi ! »
- **THEN** chez Hugo, la réponse de Léa est marquée comme une mention ; chez Léa, elle ne l'est pas

#### Scenario: Une réponse à un autre
- **WHEN** Léa répond à un message de Zoé
- **THEN** chez Hugo, la réponse n'est pas marquée
