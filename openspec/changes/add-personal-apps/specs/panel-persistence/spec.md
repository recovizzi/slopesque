## ADDED Requirements

### Requirement: Applications ouvertes gardées sur l'appareil
Le panneau SHALL garder sur l'appareil, par serveur et par compte, la liste des applications ouvertes (leur ordre,
leur date d'ouverture, la date de leur dernier passage au premier plan) et celle affichée ; à l'ouverture du panneau, elles MUST être retrouvées (ouvertes,
l'affichée à nouveau affichée). Une application inconnue ou plus ouvrable est ignorée ; 5 au plus. La mémoire de
chaque application (`useAppMemory`) MUST être gardée de même, partagée entre les salons ou propre à chacun selon
l'application, et effacée à sa fermeture (à la main ou après une semaine hors du premier plan : « Fermeture après une semaine hors du
premier plan »). Rien n'est envoyé au serveur.

#### Scenario: Recharger le panneau
- **WHEN** Léa a ouvert Sondage et une autre application, Sondage affichée, et ferme puis rouvre le panneau
- **THEN** les deux bulles sont là, dans le même ordre, et la scène montre le Sondage
