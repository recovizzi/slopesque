## ADDED Requirements

### Requirement: Son des sites du Navigateur
Le son d'un site affiché dans le Navigateur SHALL être, avec l'**accès à tous les sites** (facultatif, déjà demandé
par le Navigateur), une source du lecteur : chaque cadre qui joue (le site, ou un cadre qu'il contient, comme une
vidéo intégrée), avec le titre de ce qui joue (sa Media Session, sinon le titre de la page, sinon le site) et le
détail « Navigateur · site ». Le lecteur MUST pouvoir le mettre en pause, le reprendre et en régler le volume sans
toucher à la page visitée, ni au volume ou à la coupure que le site affiche. Le cadre du site MUST être nommé
`slp:web`, ce qui le rattache au Navigateur. **Sans** l'accès à tous les sites, rien ne MUST tourner dans les sites
pour le son : aucun lecteur pour le Navigateur, aucune demande depuis le lecteur.

#### Scenario: Une vidéo dans le Navigateur
- **WHEN** Léa, l'accès aux sites accordé, lance une vidéo dans le Navigateur
- **THEN** au bout de 3 s le lecteur apparaît ; sa pause arrête la vidéo

#### Scenario: Sans l'accès aux sites
- **WHEN** Léa, sans l'accès aux sites, lance une vidéo dans le Navigateur
- **THEN** la vidéo joue, sans lecteur ; les paramètres disent que l'accès manque

#### Scenario: Le volume du site reste le sien
- **WHEN** le site a mis sa vidéo à 80 % et Léa met le volume général à 50
- **THEN** le site relit 80 %, le son sort plus bas
