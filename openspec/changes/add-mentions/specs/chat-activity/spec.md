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
