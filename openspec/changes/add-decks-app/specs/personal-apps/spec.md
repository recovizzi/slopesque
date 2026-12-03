## MODIFIED Requirements

### Requirement: Registre des applications
Le panneau SHALL tenir un registre des applications personnelles, les mêmes pour tous les joueurs. Chaque application
MUST déclarer : un identifiant, un nom, un nom court pour sa bulle quand le nom est long (« Paquets » pour « Paquets de
cartes »), une icône de la bibliothèque, une couleur (une teinte, dessinée comme la couleur d'un joueur), un état
(`ready` : ouvrable ; `soon` : « Bientôt », visible mais jamais ouvrable), sa mémoire (`device` : partagée entre les
salons ; `room` : propre à chaque salon, pour une application à données serveur) et son chargement. Le code d'une
application MUST être un morceau séparé, chargé seulement à sa première ouverture (rien au démarrage du panneau),
pendant laquelle sa scène dit « Chargement… ».

Le registre MUST inscrire **Sondage**, **Navigateur**, **Stickers et emoji**, **Texte riche** et **Paquets de cartes**
(prêtes ; Paquets de cartes : mémoire `device`, toute sa scène, « Rien n'est perdu : tes créations sont gardées avec
ton compte. » à la fermeture) et, en « Bientôt » : Dessin, Mon ESN, Paroles.

#### Scenario: Rien chargé avant l'ouverture
- **WHEN** Léa ouvre le panneau et n'ouvre aucune application
- **THEN** le code de chaque application n'est pas chargé ; chacune l'est à sa première ouverture

#### Scenario: Paquets de cartes prête
- **WHEN** Léa ouvre le lanceur
- **THEN** « Paquets de cartes » s'ouvre (plus de « Bientôt »)
