## ADDED Requirements

### Requirement: Son d'une application sur sa bulle
La bulle d'une application ouverte SHALL porter un petit haut-parleur (en bas à droite de son disque) tant qu'une de
ses sources de son est en lecture, qu'elle soit montrée ou cachée ; son nom accessible le dit (« Navigateur, joue du
son »). Montrer une autre application ou le salon MUST NOT mettre son son en pause ; la fermer MUST l'arrêter.

#### Scenario: Haut-parleur sur la bulle
- **WHEN** une vidéo joue dans le Navigateur et Léa montre le Salon
- **THEN** la bulle du Navigateur porte un haut-parleur et la vidéo continue

#### Scenario: Plus de son
- **WHEN** la vidéo est en pause
- **THEN** la bulle n'a plus de haut-parleur
