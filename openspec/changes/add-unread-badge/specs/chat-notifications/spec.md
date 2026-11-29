## ADDED Requirements

### Requirement: Messages comptés comme non lus
Un message MUST compter comme non lu quand il vient d'un joueur autre que moi et qu'il est un message écrit ou une
image (texte, image, sticker, GIF : `text`, `media`) arrivé après le dernier message vu. Une ligne système, un vote,
un sondage continué dans le chat, une ligne de crédit social (les résultats de commande) et mes propres messages
MUST NOT compter. Le compte MUST s'écrire « 9+ » au-delà de 9 et se lire « N nouveau(x) message(s) ». Cette règle
SHALL être une fonction pure, sans DOM ni réseau ni import, dans `packages/shared` (`@slopesque/shared/unread`),
partagée par la pastille du tiroir, le compte du serveur pour la bulle de l'icône et le service worker de l'extension :
une seule règle, trois endroits. Parmi ces messages, la règle MUST compter aussi ceux qui me mentionnent (CHAT-001 :
`data.mentions` vise mon compte, ou « @everyone », ou « @activity » dont les participants figés me comptent ; et **une
réponse à mon message compte comme une mention** : quelqu'un me répond — décision de l'utilisateur, 2026-11-29 ;
savoir si un message me mentionne est la même fonction pure que le marquage du chat, `mentionsMe`, dans
`packages/shared`). La bulle de l'icône MUST trouver ces mentions comme les autres : la requête du serveur, limitée à
10 lignes, range d'abord les messages qui me mentionnent, réponses à mes messages comprises. Elle SHALL donner ensuite ce que montre une pastille selon le réglage (« Réglage
des notifications ») : son nombre, son ton — rouge (`danger`) pour les messages de joueurs, bleu (`accent`) quand l'un
d'eux me mentionne — et son libellé, pour les deux pastilles du panneau et la bulle de l'icône.

#### Scenario: Les messages d'un autre joueur
- **WHEN** après le dernier message vu, Mia écrit deux messages, le salon écrit « Mia passe à la Roulette. » et
  j'écris un message
- **THEN** le compte vaut 2

#### Scenario: Plus de neuf
- **WHEN** douze messages de joueurs n'ont pas été vus
- **THEN** le compte s'écrit « 9+ » et se lit « 12 nouveaux messages »

#### Scenario: Une mention parmi eux
- **WHEN** après le dernier message vu, Mia écrit deux messages, puis un troisième « @Léa tu viens ? » qui me mentionne
- **THEN** trois messages sont non lus, dont un qui me mentionne ; un message qui mentionne Tom ne compte pas comme une
  mention de moi

#### Scenario: Une réponse à mon message
- **WHEN** après le dernier message vu, Mia répond à un de mes messages, et Tom répond à un message de Mia
- **THEN** deux messages sont non lus, dont un qui me mentionne (la réponse de Mia) ; la pastille est bleue

#### Scenario: Une réponse après dix messages, panneau fermé
- **WHEN** le panneau fermé, Mia et Tom écrivent dix messages, puis Mia répond à un de mes messages
- **THEN** la bulle de l'icône montre « 9+ » en bleu : la réponse est trouvée malgré la limite de 10 lignes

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
Palmarès), que le tiroir soit ouvert ou fermé. L'ancienne clause « pas de notification quand l'activité du salon
n'est pas le Chat » (tâche EXT-001, 2026-11-24) n'est pas une règle : elle est remplacée par le réglage « Hors jeux »
(« Réglage des notifications ») ; sans lui, les pastilles comptent quelle que soit l'activité.

#### Scenario: Le Chat, le tiroir fermé
- **WHEN** l'activité est le Chat, je ferme le tiroir de gauche et Mia écrit
- **THEN** ni le bouton de l'en-tête ni le tiroir ne portent de pastille

### Requirement: Pastille du tiroir du chat
Le bouton de l'en-tête qui rouvre le tiroir de gauche SHALL porter une pastille pendant une activité autre que le
Chat, quand ce tiroir (qui porte alors le chat) est fermé : la pièce `Counter`, avec le nombre, le ton et le libellé
que la règle donne selon le réglage (« Réglage des notifications ») — rouge (`danger`) pour les messages de joueurs,
bleue (`accent`) dès que l'un des messages non lus me mentionne ; elle MUST NOT se montrer à 0. Le bouton se lit
« Joueurs, » suivi du libellé de la pastille.

#### Scenario: Deux messages pendant un jeu
- **WHEN** pendant un jeu, je ferme le tiroir et Mia écrit deux messages
- **THEN** le bouton du tiroir porte une pastille rouge « 2 », lue « Joueurs, 2 nouveaux messages »

#### Scenario: Une mention
- **WHEN** pendant un jeu, le tiroir fermé, Mia écrit un message puis un second qui me mentionne
- **THEN** la pastille, rouge « 1 » après le premier, devient bleue « 2 », lue « Joueurs, 2 nouveaux messages, dont une
  mention »

#### Scenario: Rouvrir le tiroir
- **WHEN** la pastille vaut 2 et que je rouvre le tiroir sur son onglet Chat
- **THEN** la pastille disparaît, et ne revient qu'avec un nouveau message après la prochaine fermeture

### Requirement: Pastille de l'onglet Chat
L'onglet Chat du tiroir de gauche SHALL porter la même pastille pendant une activité autre que le Chat, quand le
tiroir est ouvert sur un autre onglet (Joueurs, Classement, Palmarès) : le `Counter` d'un onglet de `Tabs`, avec le
nombre, le ton (rouge, bleu avec une mention) et le libellé de la règle, lu « Chat, » suivi du libellé (« Chat, 2
nouveaux messages ») ; elle MUST NOT se montrer à 0. Le bouton de l'en-tête MUST NOT porter le compte dans ce cas : un seul endroit à la fois, celui où mène le geste
qui montre les messages. Tiroir ouvert, l'onglet Chat est juste à côté des messages et un clic dessus les montre,
alors que le bouton de l'en-tête fermerait le tiroir, loin des messages ; deux pastilles pour le même compte seraient
redondantes. Fermer le tiroir depuis un autre onglet remet le même compte sur le bouton de l'en-tête.

#### Scenario: Le tiroir ouvert sur Joueurs
- **WHEN** pendant un jeu, le tiroir est ouvert sur Joueurs et Mia écrit deux messages
- **THEN** l'onglet Chat porte une pastille rouge « 2 », lue « Chat, 2 nouveaux messages », et le bouton de
  l'en-tête n'en porte aucune

#### Scenario: Une mention, le tiroir sur Joueurs
- **WHEN** l'onglet Chat porte un « 1 » rouge et que Mia écrit « @Léa à toi »
- **THEN** l'onglet Chat porte un « 2 » bleu, lu « Chat, 2 nouveaux messages, dont une mention »

#### Scenario: Fermer le tiroir depuis Joueurs
- **WHEN** l'onglet Chat porte « 2 » et que je ferme le tiroir, puis le rouvre (sur Joueurs, l'onglet laissé)
- **THEN** tiroir fermé, le bouton de l'en-tête porte « 2 » ; rouvert, l'onglet Chat le reprend et le bouton n'en
  porte plus

### Requirement: Réglage des notifications
L'onglet Extension SHALL proposer « Notifications », dans cet ordre : « Désactivées », « Uniquement les mentions »,
« Hors jeux (mentions pendant un jeu) », « Complètes » (par défaut), gardé sur l'appareil avec le thème
(`chrome.storage.local` dans l'extension, lisible par le service worker) ; une valeur inconnue ou ancienne MUST valoir
« Complètes ». Le réglage MUST s'appliquer de la même façon aux trois endroits : le bouton de l'en-tête, l'onglet Chat
du tiroir et la bulle de l'icône de l'extension. Avec N le nombre de messages non lus et M le nombre de ceux d'entre
eux qui me mentionnent (« Messages comptés comme non lus »), une pastille montre :
- **Complètes** : N ; bleue si M ≥ 1, rouge sinon ; lue « N nouveaux messages » (« …, dont une mention », « …, dont M
  mentions »).
- **Uniquement les mentions** : M, bleue, lue « M nouvelle(s) mention(s) » ; rien si M = 0, quel que soit N.
- **Hors jeux** : pendant l'activité Chat, comme « Complètes » ; pendant un jeu ou toute autre activité que le Chat,
  comme « Uniquement les mentions ». L'activité lue est l'activité actuelle du salon. Les pastilles du panneau
  n'existant que hors de l'activité Chat, elles n'y montrent que les mentions ; la bulle de l'icône suit les deux cas.
- **Désactivées** : rien.

« Uniquement les mentions » compte les messages qui me mentionnent, et non tous les messages non lus dès qu'une
mention s'y trouve : le joueur qui choisit ce réglage dit que le reste ne l'intéresse pas, et un « 7 » bleu pour une
seule mention parmi six bavardages lui ferait chercher sept choses à lire ; le nombre de mentions dit exactement ce qui
l'attend, et le bleu seul dit que c'est pour lui (décision de l'utilisateur, 2026-11-29).

Le réglage « Hors jeux » remplace l'ancienne clause « pas de notification quand l'activité du salon n'est pas le
Chat » (tâche EXT-001, 2026-11-24) : celui qui ne veut pas être dérangé pendant une partie le choisit, et une mention
le joint encore ; les autres réglages comptent quelle que soit l'activité. Un changement du réglage MUST se voir
aussitôt aux trois endroits, sans attendre le prochain réveil du service worker.

#### Scenario: Complètes
- **WHEN** le réglage vaut « Complètes », le tiroir fermé pendant un jeu, et Mia écrit un message puis « @Léa » dans un
  second
- **THEN** le bouton du tiroir porte un « 1 » rouge, puis un « 2 » bleu

#### Scenario: Uniquement les mentions
- **WHEN** le réglage vaut « Uniquement les mentions », le tiroir fermé, et Mia écrit trois messages dont un seul me
  mentionne
- **THEN** le bouton du tiroir ne porte rien avant la mention, puis un « 1 » bleu, lu « Joueurs, 1 nouvelle mention »

#### Scenario: Hors jeux, pendant le Chat
- **WHEN** le réglage vaut « Hors jeux », l'activité est le Chat, le panneau fermé, et Mia écrit un message
- **THEN** l'icône porte un « 1 » rouge

#### Scenario: Hors jeux, pendant un jeu
- **WHEN** le réglage vaut « Hors jeux », l'activité est la Roulette, le tiroir et le panneau fermés, et Mia écrit un
  message, puis un second qui me mentionne
- **THEN** ni le bouton du tiroir ni l'icône ne portent rien après le premier ; après le second, chacun porte un « 1 »
  bleu

#### Scenario: Désactivées
- **WHEN** je choisis « Désactivées », ferme le tiroir pendant un jeu, ou le laisse ouvert sur Joueurs, et que Mia
  écrit, même en me mentionnant
- **THEN** ni le bouton du tiroir ni l'onglet Chat ne portent de pastille

#### Scenario: Réglage gardé
- **WHEN** je choisis « Désactivées » puis rouvre le panneau
- **THEN** le réglage vaut toujours « Désactivées »

#### Scenario: Une valeur inconnue
- **WHEN** l'appareil garde un réglage qu'aucune version ne connaît
- **THEN** le panneau et la bulle de l'icône le lisent « Complètes »

### Requirement: Bulle de l'icône de l'extension
Le panneau fermé (ou son onglet caché), l'icône de l'extension dans la barre d'outils SHALL porter la bulle native du
navigateur (`action.setBadgeText`, `setBadgeBackgroundColor`, `setBadgeTextColor`, dans son angle) avec le nombre de
messages de joueurs non vus du salon ouvert en dernier sur l'appareil (`Device.roomKey`), « à la manière du bouton du
volet de gauche » (l'utilisateur, 2026-11-29) : la même règle (« Messages comptés comme non lus ») et le même réglage
(« Réglage des notifications »), rouge, bleue quand un message non lu me mentionne (les jetons `--danger` et
`--accent` du thème clair, recopiés dans le service worker avec le nom du jeton qu'ils suivent : une barre d'outils ne
suit aucun thème), texte blanc, « 1 » à « 9 », « 9+ » au-delà, MUST NOT se montrer à 0. Aucune icône dessinée : la bulle native existe sous Chrome et sous Firefox. La bulle MUST compter
quelle que soit l'activité du salon, sauf sous « Hors jeux » qui, pendant un jeu, ne compte que les mentions
(confirmé par l'utilisateur le 2026-11-29). Seul le salon de l'appareil est suivi.

#### Scenario: Deux messages panneau fermé
- **WHEN** je ferme le panneau, Mia écrit deux messages, et l'alarme réveille le service worker
- **THEN** l'icône porte une bulle rouge « 2 »

#### Scenario: Une mention panneau fermé
- **WHEN** je ferme le panneau, Mia écrit un message, l'alarme réveille le service worker, puis Mia écrit « @Léa »
- **THEN** l'icône porte une bulle rouge « 1 », puis, au réveil suivant, une bulle bleue « 2 »

#### Scenario: Plus de neuf
- **WHEN** le panneau fermé, douze messages de joueurs arrivent
- **THEN** la bulle de l'icône s'écrit « 9+ »

#### Scenario: Pendant un jeu
- **WHEN** l'activité du salon est le Tarot, le panneau fermé, et Mia écrit
- **THEN** sous « Complètes », la bulle de l'icône compte son message comme pendant le Chat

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
journal ; réponse `{ ok: true, value: { count, mentions, inGame } }` ou `{ ok: false, error }`). La route ne change
pas le protocole temps réel. Le serveur MUST compter avec la règle partagée les messages du salon après `since`
(`count`), et ceux d'entre eux qui mentionnent le compte qui demande (`mentions`), jusqu'à 10 de chaque (« 9+ » n'en demande pas plus), en une requête sur l'index du salon
qui prend d'abord les messages qui le mentionnent : une mention venue après dix messages ordinaires est trouvée ; seule
la liste des mentions est lue de chaque message. `inGame` dit si l'activité actuelle du salon n'est pas le Chat (pour
« Hors jeux ») ; le service worker applique la règle partagée au réglage de l'appareil. La réponse gardée l'est par
compte (les mentions sont les siennes), salon et dernier message vu ; MUST NOT créer de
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

#### Scenario: Les mentions de A
- **WHEN** après le dernier message vu par A, Eve écrit un message, puis « @Léa tu viens ? » qui mentionne A, pendant
  le Chat
- **THEN** le serveur répond à A 2 messages, dont 1 qui le mentionne, hors jeu ; à B, membre du même salon, 2 messages
  sans mention ; l'hôte passé à la Roulette, `inGame` est vrai

#### Scenario: Une mention après beaucoup de messages
- **WHEN** onze messages ordinaires puis une mention de A arrivent après le dernier message vu par A
- **THEN** le serveur répond 10 messages (« 9+ ») dont 1 qui mentionne A

#### Scenario: Un code inconnu
- **WHEN** une adresse demande le compte avec des codes inconnus
- **THEN** chaque demande est refusée (« Code inconnu. »), et au-delà de la limite des codes faux : « Trop d'essais :
  attends une minute. »

#### Scenario: Le serveur arrêté
- **WHEN** le serveur ne répond pas au réveil du service worker
- **THEN** l'icône ne porte aucune bulle, et aucune erreur n'est journalisée
