## MODIFIED Requirements

### Requirement: Registre des applications
Le panneau SHALL tenir un registre des applications personnelles, les mêmes pour tous les joueurs. Chaque application
MUST déclarer : un identifiant, un nom, un nom court pour sa bulle quand le nom est long (« Paquets » pour « Paquets de
cartes »), une icône de la bibliothèque, une couleur (une teinte, dessinée comme la couleur d'un joueur), un état
(`ready` : ouvrable ; `soon` : « Bientôt », visible mais jamais ouvrable), sa mémoire (`device` : partagée entre les
salons ; `room` : propre à chaque salon, pour une application à données serveur) et son chargement. Le code d'une
application MUST être un morceau séparé, chargé seulement à sa première ouverture (rien au démarrage du panneau),
pendant laquelle sa scène dit « Chargement… ».

Le registre MUST inscrire **Sondage** et **Navigateur** (prêtes) et, en « Bientôt » : Texte riche, Dessin, Paquets de
cartes, Stickers et emoji, Mon ESN, Paroles.

#### Scenario: Rien chargé avant l'ouverture
- **WHEN** Léa ouvre le panneau et n'ouvre aucune application
- **THEN** le code du Sondage et celui du Navigateur ne sont pas chargés ; chacun l'est à sa première ouverture
