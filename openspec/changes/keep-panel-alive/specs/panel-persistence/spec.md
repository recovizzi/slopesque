## ADDED Requirements

### Requirement: Panneau gardé par le son
Le panneau SHALL être **caché** au lieu d'être déchargé quand on le ferme (✕, Échap, l'icône, le raccourci, ou une
fermeture venue d'un autre onglet en mode « toutes les pages ») tant qu'une source est dans le lecteur du son (« Ce que
tient le lecteur ») : rien à l'écran, le clavier et les clics rendus à la page, mais l'app, ses applications et leurs
cadres gardés tels quels (un média continue, sa position gardée). Une source **en lecture** MUST le garder caché sans
limite ; plus rien en lecture mais une source encore dans le lecteur (en pause, finie, muette) MUST le garder caché
**10 minutes**, puis le décharger ; le compte MUST repartir de zéro quand une source rejoue puis s'arrête. Plus aucune
source dans le lecteur (le Navigateur fermé, sa page changée) MUST le décharger aussitôt. Sans source au moment de
fermer, le panneau MUST être déchargé comme avant. L'ouvrir (l'icône, le raccourci, une ouverture venue d'un autre
onglet) MUST montrer le panneau caché tel qu'il était : même place, même taille, mêmes applications, même page et même
position du média, le focus dans le panneau. Changer de page dans l'onglet décharge le panneau, caché ou non.

#### Scenario: Fermer pendant une vidéo
- **WHEN** une vidéo joue dans le Navigateur et Léa ferme le panneau par ✕
- **THEN** le panneau disparaît, la vidéo continue ; Léa tape et clique dans la page comme sans panneau

#### Scenario: Rouvrir
- **WHEN** le panneau est caché depuis 20 minutes, la vidéo toujours en lecture, et Léa clique sur l'icône
- **THEN** le panneau revient à sa place, la vidéo plus loin, sans rechargement

#### Scenario: Tout en pause
- **WHEN** Léa met la vidéo en pause puis ferme le panneau par Échap
- **THEN** le panneau est caché ; sans reprise pendant 10 minutes, il est déchargé, et la prochaine ouverture repart
  d'un panneau neuf

#### Scenario: La vidéo reprend
- **WHEN** le panneau est caché, tout en pause depuis 9 minutes, et la vidéo reprend puis s'arrête de nouveau
- **THEN** le panneau reste caché 10 minutes de plus après le nouvel arrêt

#### Scenario: Plus de source
- **WHEN** Léa ferme le Navigateur, puis le panneau
- **THEN** le panneau est déchargé aussitôt, comme avant

#### Scenario: Changer de page
- **WHEN** le panneau est caché et Léa suit un lien dans l'onglet
- **THEN** le panneau et la vidéo sont perdus avec la page

### Requirement: Panneau caché, fermé pour le salon
Caché, le panneau MUST valoir **fermé** pour le salon : il n'écrit plus le dernier message vu (la bulle de l'icône compte
les nouveaux messages), sa connexion suit la règle d'un onglet caché (lâchée après 30 s, reprise avec l'état complet
quand il est montré), et la présence suit (absent 15 s après la connexion lâchée). L'extension MUST dire au panneau
qu'il est caché ou montré par sa propre messagerie, jamais par un message qu'une page pourrait écrire ; le panneau
MUST ne prendre que le message de son propre cadre.

#### Scenario: Des messages pendant que c'est caché
- **WHEN** le panneau de Léa est caché par le son et Mia écrit deux messages
- **THEN** l'icône porte « 2 » ; Léa rouvre le panneau, la bulle disparaît

#### Scenario: Présence
- **WHEN** le panneau de Léa est caché depuis une minute
- **THEN** Mia voit Léa absente ; Léa rouvre le panneau, elle est de nouveau là

### Requirement: Toutes les pages et panneau caché
Avec « Rester ouvert sur toutes les pages », fermer le panneau dans un onglet MUST le fermer dans chaque onglet selon
la règle de cet onglet (caché là où son lecteur tient une source, déchargé ailleurs) ; l'ouvrir dans un onglet MUST
l'ouvrir partout : un panneau caché est montré tel qu'il était, les autres onglets reçoivent un panneau neuf. Une page
chargée pendant que le panneau est fermé n'en a pas.

#### Scenario: Fermer depuis un autre onglet
- **WHEN** l'option est activée, une vidéo joue dans le panneau de l'onglet 1, et Léa ferme le panneau dans l'onglet 2
- **THEN** le panneau de l'onglet 2 est déchargé ; celui de l'onglet 1 est caché, la vidéo continue

#### Scenario: Ouvrir depuis un autre onglet
- **WHEN** ensuite Léa ouvre le panneau dans l'onglet 2 par l'icône
- **THEN** l'onglet 1 montre son panneau tel qu'il était, la vidéo plus loin ; l'onglet 2 a un panneau neuf
