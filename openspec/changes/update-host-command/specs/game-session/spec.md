## MODIFIED Requirements

### Requirement: Rôle d'hôte
Un salon MUST avoir exactement un hôte. L'hôte MUST pouvoir donner son rôle à un autre joueur depuis le classement
(ou la liste des joueurs). Un autre joueur MUST pouvoir prendre le rôle avec la commande **/hote** du chat, à une
condition : l'hôte est **absent depuis 5 min ou plus** (ou a quitté le salon).
- Condition remplie : le rôle MUST passer au demandeur tout de suite, sans vote, et le chat MUST dire seulement
  « <nom> a pris la place d'hôte du salon. »
- Condition non remplie : rien ne MUST changer ni s'écrire dans le chat ; le demandeur seul MUST lire, sous le champ
  (la note des commandes qui échouent), pourquoi et quand il pourra :
  - l'hôte est là : « L'hôte est là : tu pourras prendre sa place s'il est absent depuis 5 min. »
  - l'hôte est absent depuis moins de 5 min : « L'hôte est absent depuis <durée> : tu pourras prendre sa place dans
    <reste> min. », où <durée> s'écrit comme l'infobulle d'absence (« Durée d'absence lisible » : arrondie vers le bas,
    « 1 min » au moins) et <reste> est le temps jusqu'aux 5 min, arrondi vers le haut (1 au moins).
  - le demandeur est déjà l'hôte : « Tu es déjà l'hôte. »

Le serveur MUST écrire ces refus (la réponse d'erreur de la commande) : un client plus ancien les affiche tels quels.
Le rôle ne MUST jamais changer de main tout seul : cela remplace la reprise automatique par le plus ancien joueur,
jugée peu claire.

#### Scenario: Donner le rôle
- **WHEN** l'hôte clique la couronne à côté d'un joueur dans le classement
- **THEN** ce joueur devient hôte et l'ancien hôte devient candidat

#### Scenario: L'hôte est absent depuis 6 min
- **WHEN** Léa, l'hôte, a fermé sa fenêtre il y a 6 min et Ana écrit /hote
- **THEN** Ana devient l'hôte tout de suite, et le chat dit seulement « Ana a pris la place d'hôte du salon. »

#### Scenario: L'hôte est là
- **WHEN** Léa, l'hôte, est connectée et j'écris /hote
- **THEN** rien ne s'écrit dans le chat, aucun vote ne s'ouvre, et je lis seul « L'hôte est là : tu pourras prendre sa
  place s'il est absent depuis 5 min. »

#### Scenario: L'hôte est absent depuis 2 min
- **WHEN** Léa, l'hôte, a fermé sa fenêtre il y a 2 min 30 s et j'écris /hote
- **THEN** rien ne s'écrit dans le chat, et je lis seul « L'hôte est absent depuis 2 min : tu pourras prendre sa place
  dans 3 min. »

#### Scenario: Déjà l'hôte
- **WHEN** l'hôte écrit /hote
- **THEN** il lit seul « Tu es déjà l'hôte. »

### Requirement: Présence des joueurs
Un joueur dont la fenêtre ou l'extension est fermée MUST être marqué **absent** dans la liste des joueurs et le
classement, avec une icône (une lune) à côté de son nom. À partir de **5 min** d'absence, l'icône MUST changer (une
lune avec un « z », orange) : c'est le seuil à partir duquel /hote donne le rôle de l'hôte. Le survol de l'icône
MUST dire depuis combien de temps. Les absents MUST ne pas compter dans les joueurs connectés d'un vote.

#### Scenario: Malo a fermé sa fenêtre
- **WHEN** Malo ferme sa fenêtre depuis 2 min
- **THEN** une lune apparaît à côté de son nom ; à 5 min, elle devient la lune avec un « z »
