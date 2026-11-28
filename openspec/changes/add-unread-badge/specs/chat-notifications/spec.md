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

### Requirement: Pastille du tiroir du chat
Le bouton de l'en-tête qui rouvre le tiroir de gauche SHALL porter une pastille rouge, pendant une activité autre
que le Chat, quand ce tiroir (qui porte alors le chat) est fermé : la pièce `Counter`, ton `danger`, avec le nombre
de messages non lus arrivés depuis sa fermeture ; elle MUST NOT se montrer à 0. Le compte se fait dans le panneau,
à partir des messages reçus (aucune route du serveur, aucun changement du protocole). Le tiroir ouvert, quel que soit
son onglet, ou l'activité Chat (le chat est alors la page) MUST valoir « vu » : rouvrir le tiroir ou passer au Chat
vide la pastille. Changer de salon MUST NOT compter les messages de l'autre salon. Le ton bleu (`accent`) est réservé
à la mention (CHAT-001). La règle « pas de notification quand l'activité du salon n'est pas le Chat » de la tâche
EXT-001 concerne la bulle de l'icône (panneau fermé) et MUST NOT s'appliquer à cette pastille, qui n'existe que hors
de l'activité Chat.

#### Scenario: Deux messages pendant un jeu
- **WHEN** pendant un jeu, je ferme le tiroir et Mia écrit deux messages
- **THEN** le bouton du tiroir porte une pastille rouge « 2 », lue « Joueurs, 2 nouveaux messages »

#### Scenario: Rouvrir le tiroir
- **WHEN** la pastille vaut 2 et que je rouvre le tiroir
- **THEN** la pastille disparaît, et ne revient qu'avec un nouveau message après la prochaine fermeture

#### Scenario: Retour au Chat
- **WHEN** la pastille vaut 3 et que l'hôte passe à l'activité Chat
- **THEN** aucune pastille n'est montrée, et les messages lus sur la page du Chat ne comptent pas au jeu suivant

### Requirement: Réglage des notifications
L'onglet Extension SHALL proposer « Notifications » : « Désactivées », « Uniquement les mentions » ou « Complètes »
(par défaut), gardé sur l'appareil avec le thème (`chrome.storage.local` dans l'extension, lisible par le service
worker). « Désactivées » MUST cacher la pastille ; « Uniquement les mentions » ne MUST montrer que les mentions, et
donc rien tant que les mentions (CHAT-001) n'existent pas ; « Complètes » montre la pastille rouge. La future bulle de
l'icône SHALL lire le même réglage.

#### Scenario: Désactivées
- **WHEN** je choisis « Désactivées », ferme le tiroir pendant un jeu et que Mia écrit
- **THEN** le bouton du tiroir ne porte aucune pastille

#### Scenario: Réglage gardé
- **WHEN** je choisis « Désactivées » puis rouvre le panneau
- **THEN** le réglage vaut toujours « Désactivées »
