## MODIFIED Requirements

### Requirement: Compte de la bulle par le serveur
Le service worker de l'extension SHALL se réveiller par une alarme (`chrome.alarms`, permission `alarms`, sans
avertissement à l'installation sous Chrome ni sous Firefox) toutes les 30 s, et demander au serveur le compte par
`POST /api/unread` (`{ code, room, after }` : le code de l'appareil dans le corps, jamais dans l'adresse ni un
journal ; réponse `{ ok: true, value: { count, mentionCount, inGame } }` ou `{ ok: false, error }`). La route ne change
pas le protocole temps réel. Le serveur MUST compter avec la règle partagée les messages du salon après `after`
(`count`), et ceux d'entre eux qui mentionnent le compte qui demande (`mentionCount`), jusqu'à 10 de chaque (« 9+ » n'en demande pas plus), en une requête sur l'index du salon
qui prend d'abord les messages qui le mentionnent : une mention venue après dix messages ordinaires est trouvée ; seule
la liste des mentions est lue de chaque message. `inGame` dit si l'activité actuelle du salon n'est pas le Chat (pour
« Hors jeux ») ; le service worker applique la règle partagée au réglage de l'appareil. La réponse gardée l'est par
compte (les mentions sont les siennes), salon et dernier message vu ; MUST NOT créer de
compte, ni toucher à la présence ou au « vu », ni renvoyer un message ; un salon dont le compte n'est pas membre, ou
inconnu, MUST compter 0 (rien n'est dit de lui). Un code inconnu MUST être refusé et compté comme un essai de code
faux de l'adresse (la même limite qu'à la connexion). La route MUST être limitée par adresse (60 par minute) et par
compte (10 par minute : chaque navigateur demande deux fois par minute), et garder la même réponse 10 s (Redis). Sans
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
