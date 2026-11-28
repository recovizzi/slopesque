## ADDED Requirements

### Requirement: Messages comptés comme non lus
Un message MUST compter comme non lu quand il vient d'un joueur autre que moi et qu'il est un message écrit ou une
image (texte, image, sticker, GIF : `text`, `media`) arrivé après le dernier message vu. Une ligne système, un vote,
un sondage continué dans le chat, une ligne de crédit social (les résultats de commande) et mes propres messages
MUST NOT compter. Le compte MUST s'écrire « 9+ » au-delà de 9 et se lire « N nouveau(x) message(s) ». Cette règle
SHALL être une fonction pure, sans DOM ni réseau, partagée par la pastille du tiroir et la future bulle de l'icône de
l'extension (EXT-001) : une seule règle, deux endroits.

#### Scenario: Les messages d'un autre joueur
- **WHEN** après le dernier message vu, Mia écrit deux messages, le salon écrit « Mia passe à la Roulette. » et
  j'écris un message
- **THEN** le compte vaut 2

#### Scenario: Plus de neuf
- **WHEN** douze messages de joueurs n'ont pas été vus
- **THEN** le compte s'écrit « 9+ » et se lit « 12 nouveaux messages »

### Requirement: Chat vu
Les messages du chat MUST valoir « vus » quand l'activité du salon est le Chat (le chat est alors la scène : il ne
peut pas être mis de côté), ou quand le tiroir de gauche est ouvert ET que son onglet Chat est choisi. Le tiroir
fermé, ou ouvert sur un autre onglet (Joueurs, Classement, Palmarès), MUST NOT valoir « vu » : le chat est mis de
côté et ses messages comptent. Le compte, un seul, MUST partir du dernier message vu : passer à l'onglet Chat, rouvrir
le tiroir sur l'onglet Chat ou passer à l'activité Chat le vide, et seuls les messages arrivés depuis comptent
ensuite. Changer de salon MUST NOT compter les messages de l'autre salon. Le compte se fait dans le panneau, à partir
des messages reçus (aucune route du serveur, aucun changement du protocole).

#### Scenario: Passer à l'onglet Chat
- **WHEN** pendant un jeu, le tiroir est ouvert sur Joueurs, Mia écrit deux messages, puis je choisis l'onglet Chat
- **THEN** le compte est vidé, et revenir sur Joueurs ne le fait pas revenir sans un nouveau message

#### Scenario: Retour au Chat
- **WHEN** le compte vaut 3 et que l'hôte passe à l'activité Chat
- **THEN** aucune pastille n'est montrée, et les messages lus sur la page du Chat ne comptent pas au jeu suivant

### Requirement: Aucune pastille pendant l'activité Chat
Pendant l'activité Chat, le chat est la scène et ne peut pas être caché : une pastille de messages non lus MUST NOT
se montrer, ni sur le bouton de l'en-tête ni dans le tiroir de gauche (qui ne porte alors que Joueurs et
Palmarès), que le tiroir soit ouvert ou fermé. La règle « pas de notification quand l'activité du salon n'est pas le
Chat » de la tâche EXT-001 concerne la future bulle de l'icône de l'extension (panneau fermé) et y reste réservée ;
elle MUST NOT s'appliquer aux pastilles du panneau, qui n'existent que hors de l'activité Chat.

#### Scenario: Le Chat, le tiroir fermé
- **WHEN** l'activité est le Chat, je ferme le tiroir de gauche et Mia écrit
- **THEN** ni le bouton de l'en-tête ni le tiroir ne portent de pastille

### Requirement: Pastille du tiroir du chat
Le bouton de l'en-tête qui rouvre le tiroir de gauche SHALL porter une pastille rouge pendant une activité autre que
le Chat, quand ce tiroir (qui porte alors le chat) est fermé : la pièce `Counter`, ton `danger`, avec le nombre de
messages non lus ; elle MUST NOT se montrer à 0. Le ton bleu (`accent`) est réservé à la mention (CHAT-001).

#### Scenario: Deux messages pendant un jeu
- **WHEN** pendant un jeu, je ferme le tiroir et Mia écrit deux messages
- **THEN** le bouton du tiroir porte une pastille rouge « 2 », lue « Joueurs, 2 nouveaux messages »

#### Scenario: Rouvrir le tiroir
- **WHEN** la pastille vaut 2 et que je rouvre le tiroir sur son onglet Chat
- **THEN** la pastille disparaît, et ne revient qu'avec un nouveau message après la prochaine fermeture

### Requirement: Pastille de l'onglet Chat
L'onglet Chat du tiroir de gauche SHALL porter la même pastille rouge pendant une activité autre que le Chat, quand
le tiroir est ouvert sur un autre onglet (Joueurs, Classement, Palmarès) : le `Counter` d'un onglet de `Tabs`, ton
`danger`, avec le nombre de messages non lus, lu « Chat, N nouveau(x) message(s) » ; elle MUST NOT se montrer à 0. Le bouton de l'en-tête MUST NOT porter le compte dans ce cas : un seul endroit à la fois, celui où mène le geste
qui montre les messages. Tiroir ouvert, l'onglet Chat est juste à côté des messages et un clic dessus les montre,
alors que le bouton de l'en-tête fermerait le tiroir, loin des messages ; deux pastilles pour le même compte seraient
redondantes. Fermer le tiroir depuis un autre onglet remet le même compte sur le bouton de l'en-tête.

#### Scenario: Le tiroir ouvert sur Joueurs
- **WHEN** pendant un jeu, le tiroir est ouvert sur Joueurs et Mia écrit deux messages
- **THEN** l'onglet Chat porte une pastille rouge « 2 », lue « Chat, 2 nouveaux messages », et le bouton de
  l'en-tête n'en porte aucune

#### Scenario: Fermer le tiroir depuis Joueurs
- **WHEN** l'onglet Chat porte « 2 » et que je ferme le tiroir, puis le rouvre (sur Joueurs, l'onglet laissé)
- **THEN** tiroir fermé, le bouton de l'en-tête porte « 2 » ; rouvert, l'onglet Chat le reprend et le bouton n'en
  porte plus

### Requirement: Réglage des notifications
L'onglet Extension SHALL proposer « Notifications » : « Désactivées », « Uniquement les mentions » ou « Complètes »
(par défaut), gardé sur l'appareil avec le thème (`chrome.storage.local` dans l'extension, lisible par le service
worker). Le réglage MUST s'appliquer de la même façon aux deux endroits du panneau, le bouton de l'en-tête et l'onglet
Chat du tiroir. « Désactivées » MUST cacher la pastille ; « Uniquement les mentions » ne MUST montrer que les
mentions, et donc rien tant que les mentions (CHAT-001) n'existent pas ; « Complètes » montre la pastille rouge. La future bulle de
l'icône SHALL lire le même réglage.

#### Scenario: Désactivées
- **WHEN** je choisis « Désactivées », ferme le tiroir pendant un jeu, ou le laisse ouvert sur Joueurs, et que Mia
  écrit
- **THEN** ni le bouton du tiroir ni l'onglet Chat ne portent de pastille

#### Scenario: Réglage gardé
- **WHEN** je choisis « Désactivées » puis rouvre le panneau
- **THEN** le réglage vaut toujours « Désactivées »
