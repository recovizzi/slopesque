## ADDED Requirements

### Requirement: Brouillon du chat gardé
Le message en cours d'écriture dans le champ du chat (le **brouillon**) MUST être gardé quand le chat passe du tiroir
de gauche à la scène (ou l'inverse, au changement d'activité ou d'onglet du tiroir) et quand le panneau est fermé puis
rouvert, sur la même page ou une autre. Il MUST être gardé sur l'appareil seulement (stockage local du navigateur, jamais
envoyé au serveur), **un par salon** (et par serveur et par compte) : le brouillon d'un salon n'apparaît jamais dans un
autre. Seul le texte est gardé (ni le message auquel on répond, ni l'image en attente, ni les suggestions ouvertes).
Envoyer le message (ou la commande) MUST vider le brouillon ; un champ vidé ne garde rien. Ce qui est écrit dans
le champ pendant que le serveur répond à un envoi MUST être gardé (la réponse ne vide que le texte parti). Un brouillon MUST expirer
**24 heures** après sa dernière modification : passé ce délai, il n'est plus proposé et il est effacé de l'appareil. Un
stockage refusé ou plein (navigation privée) MUST laisser le champ fonctionner normalement, sans brouillon gardé.

#### Scenario: Le chat change de place
- **WHEN** le joueur écrit « à tout à l'heure » sans l'envoyer dans le chat du tiroir, puis l'hôte passe à l'activité Chat
- **THEN** le chat, désormais sur la scène, montre « à tout à l'heure » dans son champ

#### Scenario: Panneau fermé puis rouvert
- **WHEN** le joueur écrit un message sans l'envoyer, ferme le panneau, puis le rouvre dans le même salon
- **THEN** le champ du chat montre le message tel qu'il l'avait laissé

#### Scenario: Message envoyé
- **WHEN** le joueur envoie le message, puis ferme et rouvre le panneau
- **THEN** le champ du chat est vide

#### Scenario: Message suivant écrit pendant l'envoi
- **WHEN** le joueur envoie « salut » puis écrit « ça va ? » avant que le serveur ait répondu pour « salut »
- **THEN** la réponse du serveur ne vide pas le champ : « ça va ? » y reste et peut partir à son tour

#### Scenario: Un autre salon
- **WHEN** le joueur a un brouillon dans un salon et entre dans un autre salon
- **THEN** le champ du chat de l'autre salon est vide (ou montre son propre brouillon)

#### Scenario: Brouillon trop ancien
- **WHEN** le joueur rouvre le panneau plus de 24 heures après avoir écrit son brouillon sans y toucher
- **THEN** le champ du chat est vide et le brouillon n'est plus sur l'appareil
