## ADDED Requirements

### Requirement: Messages comptés comme non lus
Un message MUST compter comme non lu quand il vient d'un joueur autre que moi et qu'il est un message écrit ou une
image (texte, image, sticker, GIF : `text`, `media`) arrivé après le dernier message vu. Une ligne système, un vote,
un sondage continué dans le chat, une ligne de crédit social (les résultats de commande) et mes propres messages
MUST NOT compter. Le compte MUST s'écrire « 9+ » au-delà de 9 et se lire « N nouveau(x) message(s) ». Cette règle
SHALL être une fonction pure, sans DOM ni réseau ni import, dans `packages/shared` (`@slopesque/shared/unread`),
partagée par la pastille du tiroir, le compte du serveur pour la bulle de l'icône et le service worker de l'extension :
une seule règle, trois endroits. Elle SHALL donner aussi le ton de la pastille : rouge (`danger`) pour les messages de
joueurs, bleu (`accent`) quand l'un d'eux me mentionne (CHAT-001), pour les deux bulles.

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
Chat » de la tâche EXT-001 MUST NOT s'appliquer aux pastilles du panneau, qui n'existent que hors de l'activité Chat
(ni à la bulle de l'icône : voir « Bulle de l'icône de l'extension »).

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
mentions, et donc rien tant que les mentions (CHAT-001) n'existent pas ; « Complètes » montre la pastille rouge. La bulle de
l'icône de l'extension MUST lire le même réglage (le service worker lit `slp-device` dans `chrome.storage.local`), et
un changement du réglage MUST s'y voir aussitôt, sans attendre le prochain réveil.

#### Scenario: Désactivées
- **WHEN** je choisis « Désactivées », ferme le tiroir pendant un jeu, ou le laisse ouvert sur Joueurs, et que Mia
  écrit
- **THEN** ni le bouton du tiroir ni l'onglet Chat ne portent de pastille

#### Scenario: Réglage gardé
- **WHEN** je choisis « Désactivées » puis rouvre le panneau
- **THEN** le réglage vaut toujours « Désactivées »

### Requirement: Bulle de l'icône de l'extension
Le panneau fermé (ou son onglet caché), l'icône de l'extension dans la barre d'outils SHALL porter la bulle native du
navigateur (`action.setBadgeText`, `setBadgeBackgroundColor`, `setBadgeTextColor`, dans son angle) avec le nombre de
messages de joueurs non vus du salon ouvert en dernier sur l'appareil (`Device.roomKey`), « à la manière du bouton du
volet de gauche » (l'utilisateur, 2026-11-29) : la même règle (« Messages comptés comme non lus »), rouge (jeton
`--danger` du thème clair : une barre d'outils ne suit aucun thème), texte blanc, « 1 » à « 9 », « 9+ » au-delà, MUST
NOT se montrer à 0. Aucune icône dessinée : la bulle native existe sous Chrome et sous Firefox. La bulle MUST compter
quelle que soit l'activité du salon : la règle « pas de notification quand l'activité du salon n'est pas le Chat » de
la tâche EXT-001 ne s'applique pas (décision ci-dessous). Le ton bleu (`accent`) est réservé à la mention (CHAT-001) :
le service worker passe le ton de la règle partagée, le compte du serveur l'ajoutera (`mention`) sans autre changement
de l'extension.

#### Scenario: Deux messages panneau fermé
- **WHEN** je ferme le panneau, Mia écrit deux messages, et l'alarme réveille le service worker
- **THEN** l'icône porte une bulle rouge « 2 »

#### Scenario: Plus de neuf
- **WHEN** le panneau fermé, douze messages de joueurs arrivent
- **THEN** la bulle de l'icône s'écrit « 9+ »

#### Scenario: Pendant un jeu
- **WHEN** l'activité du salon est le Tarot, le panneau fermé, et Mia écrit
- **THEN** la bulle de l'icône compte son message comme pendant le Chat

#### Scenario: Désactivées
- **WHEN** le réglage vaut « Désactivées », le panneau fermé, et Mia écrit
- **THEN** l'icône ne porte aucune bulle ; repasser à « Complètes » la montre aussitôt avec le compte

### Requirement: Vu par le panneau ouvert
Le panneau ouvert, visible et entré dans son salon MUST écrire dans `chrome.storage.local` (`slp-seen`) la clé du salon
et l'id du dernier message qu'il montre, à nouveau à chaque nouveau message ; MUST NOT l'écrire avant d'être entré dans
le salon (le chat gardé sur l'appareil peut être ancien), ni tant que son onglet est caché (il reste connecté 30 s). Un
changement de `slp-seen` MUST vider la bulle de l'icône aussitôt : ouvrir le panneau la vide. Pour la bulle de l'icône,
le panneau ouvert vaut « vu » quel que soit l'état du tiroir (la pastille du tiroir prend alors le relais dans le
panneau). Un autre salon, un autre compte ou un autre serveur vident la bulle, qui ne compte qu'à partir de ce que le
panneau a montré de ce salon ; rien n'est compté pour un salon que le panneau n'a jamais montré.

#### Scenario: Rouvrir le panneau
- **WHEN** l'icône porte « 2 » et que je rouvre le panneau
- **THEN** la bulle disparaît, et ne revient qu'avec un nouveau message après la prochaine fermeture

### Requirement: Compte de la bulle par le serveur
Le service worker de l'extension SHALL se réveiller par une alarme (`chrome.alarms`, permission `alarms`, sans
avertissement à l'installation sous Chrome ni sous Firefox) toutes les minutes, et demander au serveur le compte par
`POST /api/unread` (`{ code, room, since }` : le code de l'appareil dans le corps, jamais dans l'adresse ni un
journal ; réponse `{ ok: true, value: { count } }` ou `{ ok: false, error }`). La route est ajoutée sans rien changer
pour l'extension 0.1.0 ni au protocole temps réel. Le serveur MUST compter avec la règle partagée les messages du salon
après `since`, jusqu'à 10 (« 9+ » n'en demande pas plus), en une requête sur l'index du salon ; MUST NOT créer de
compte, ni toucher à la présence ou au « vu », ni renvoyer un message ; un salon dont le compte n'est pas membre, ou
inconnu, MUST compter 0 (rien n'est dit de lui). Un code inconnu MUST être refusé et compté comme un essai de code
faux de l'adresse (la même limite qu'à la connexion). La route MUST être limitée par adresse (60 par minute) et par
compte (10 par minute : chaque navigateur demande une fois par minute), et garder la même réponse 20 s (Redis). Sans
serveur, sans réseau, sur un refus ou une erreur, le service worker MUST NOT montrer de bulle ni journaliser d'erreur ;
sans Redis, les limites se comptent en mémoire et rien n'est gardé : la bulle marche encore.

#### Scenario: Ce qui compte
- **WHEN** après le dernier message vu par A, Mia écrit deux messages, l'hôte passe à la Roulette et A écrit depuis un
  autre appareil
- **THEN** le serveur répond 2 à A

#### Scenario: Un code inconnu
- **WHEN** une adresse demande le compte avec des codes inconnus
- **THEN** chaque demande est refusée (« Code inconnu. »), et au-delà de la limite des codes faux : « Trop d'essais :
  attends une minute. »

#### Scenario: Le serveur arrêté
- **WHEN** le serveur ne répond pas au réveil du service worker
- **THEN** l'icône ne porte aucune bulle, et aucune erreur n'est journalisée
