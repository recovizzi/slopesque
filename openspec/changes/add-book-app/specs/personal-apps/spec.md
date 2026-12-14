## ADDED Requirements

### Requirement: Ma Petite Histoire dans le registre
Le registre SHALL inscrire **Ma Petite Histoire** (id `book`) : icône livre ouvert (nouvelle), la teinte **258**, mémoire `device`, toute sa scène (l'atelier gère son défilement), le chat
replié sous 1400 px de large, et à la fermeture « Rien n'est perdu : tes livres restent sur cet appareil. ». Son entrée
MUST être un fichier de premier niveau de `features/book/`, chargé à la première ouverture. Son entretien (un petit
morceau, sans le reste de l'application) MUST poser le point rouge de sa bulle 3 jours avant la fin d'un livre en ligne
et pour le rappel de sauvegarde. Elle MUST rester en **« Bientôt »** (ouvrable en développement seulement) jusqu'au
dernier jalon de ce changement, puis devenir prête.
Spec : F-005, F-005b, F-005c, F-145b, F-127.

#### Scenario: Bientôt dans une release
- **WHEN** Léa ouvre le lanceur d'une extension publiée avant la fin du développement
- **THEN** « Ma Petite Histoire » est visible avec « Bientôt » et ne s'ouvre pas ; en développement, elle s'ouvre

#### Scenario: Une publication qui expire
- **WHEN** un livre de Léa expire dans 2 jours
- **THEN** la bulle de l'application porte un point rouge, sans que l'application soit chargée en entier
