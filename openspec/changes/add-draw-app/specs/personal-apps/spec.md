## MODIFIED Requirements

### Requirement: Registre des applications
Le panneau SHALL tenir un registre des applications personnelles, les mêmes pour tous les joueurs. Chaque application
MUST déclarer : un identifiant, un nom, un nom court pour sa bulle quand le nom est long (« Paquets » pour « Paquets de
cartes »), une icône de la bibliothèque, une couleur (une teinte, dessinée comme la couleur d'un joueur), un état
(`ready` : ouvrable ; `soon` : « Bientôt », visible mais jamais ouvrable), sa mémoire (`device` : partagée entre les
salons ; `room` : propre à chaque salon, pour une application à données serveur) et son chargement ; elle MAY
déclarer en plus son **entretien** (un travail lancé même fermée, chargé à part) et la **largeur de panneau** sous
laquelle elle replie le volet de gauche. Le code d'une application MUST être un morceau séparé, chargé seulement à sa
première ouverture (rien au démarrage du panneau), pendant laquelle sa scène dit « Chargement… ».

Le registre MUST inscrire **Sondage**, **Navigateur**, **Stickers et emoji**, **Texte riche**, **Paquets de cartes**
et **Dessin** (prêtes ; Dessin : mémoire `device`, toute sa scène, un entretien — les projets de plus de 30 jours —,
le volet replié sous 900 px, « Rien n'est perdu : tes projets restent sur cet appareil 30 jours après leur dernière
ouverture. » à la fermeture) et, en « Bientôt » : Mon ESN, Paroles.

#### Scenario: Rien chargé avant l'ouverture
- **WHEN** Léa ouvre le panneau et n'ouvre aucune application
- **THEN** le code de chaque application n'est pas chargé ; chacune l'est à sa première ouverture (seul l'entretien de
  Dessin, un petit morceau à part, est chargé)

#### Scenario: Dessin prête
- **WHEN** Léa ouvre le lanceur
- **THEN** « Dessin » s'ouvre (plus de « Bientôt »)

### Requirement: API des applications
Une application SHALL disposer de :
- `appSlot(appId, key, initial, isValid)` : déclare une valeur (JSON) de la mémoire de l'application, gardée sur
  l'appareil, partagée entre les salons ou propre au salon selon la déclaration de l'application, relue au
  rechargement du panneau, effacée à la fermeture de l'application (à la main, ou après une semaine hors du premier
  plan) ; une valeur relue que sa vérification `isValid` refuse (celle d'une ancienne version, une valeur abîmée)
  vaut la valeur initiale ; `useAppSlot(slot)` la lit comme `useState` dans un composant, `slot.get()` / `slot.set(v)`
  hors d'un composant ; le brouillon et les réglages du Sondage (durée, secret, minimum…) sont ainsi gardés tant que
  l'application reste ouverte ;
- `useAppDot(appId)` : une fonction qui pose (ou retire) le point rouge de sa bulle ; ignorée quand l'application est
  affichée ; le point MUST s'effacer quand elle s'affiche ;
- **`openApp(appId, demande?)`** : le seul moyen, pour le panneau ou une autre application, d'**ouvrir une
  application** (l'afficher, l'ouvrir — avec la confirmation de la 6e —, fermer le lanceur) en lui passant une
  **demande** typée : chaque application déclare dans son propre module le type de ses demandes (rien n'est écrit pour
  elle dans `features/apps/`). La demande MUST attendre **en mémoire** (un fichier y tient ; jamais sur le disque)
  jusqu'à ce que l'application la prenne ; une seule par application (une nouvelle remplace l'ancienne) ; elle MUST
  être abandonnée si la confirmation de la 6e est annulée ou si l'application est fermée ;
- **`useAppRequest(appId, prendre)`** : l'application prend la demande qui l'attend à son montage, puis chaque
  nouvelle aussitôt ;
- une demande MAY porter une **sortie de retour** : un libellé, une icône et une fonction qui reçoit un fichier et
  dit si elle a réussi (« Répondre à Léa avec ce dessin », « Remplacer l'image du document »).

Le Navigateur (une adresse), Stickers et emoji (un onglet), le Texte riche (un document à modifier), Paquets de cartes
et `/apps` MUST passer par `openApp`.

#### Scenario: Un point sur une application cachée
- **WHEN** l'application Sondage, masquée derrière une autre, pose son point
- **THEN** sa bulle porte un point rouge, qui s'efface quand Léa l'affiche

#### Scenario: Une demande pour une application pas encore montée
- **WHEN** Hugo clique sur un lien « Ouvrir dans le Navigateur » alors que le Navigateur n'est pas ouvert
- **THEN** le Navigateur s'ouvre et charge cette adresse dès son montage

#### Scenario: La 6e annulée
- **WHEN** cinq applications sont ouvertes, Hugo clique sur le crayon de la visionneuse et annule la confirmation
- **THEN** Dessin ne s'ouvre pas et l'image demandée est oubliée : une ouverture suivante de Dessin montre son accueil

## ADDED Requirements

### Requirement: Entretien des applications
Une application qui le déclare SHALL avoir son **entretien** lancé quand les applications se chargent (ouverture du
panneau, changement de compte ou de serveur), qu'elle soit ouverte ou non, sans charger son morceau principal ; un
échec de l'entretien MUST être silencieux pour le joueur (rien n'est bloqué) et réessayé au chargement suivant.

#### Scenario: Dessin jamais ouverte
- **WHEN** Léa ouvre le panneau sans avoir Dessin parmi ses applications ouvertes
- **THEN** l'entretien de Dessin supprime ses projets de plus de 30 jours, et le code de l'éditeur n'est pas chargé

### Requirement: Volet replié pour une application qui demande de la place
Une application qui déclare une largeur SHALL, quand elle s'affiche dans un panneau **plus étroit**, replier le volet
de gauche (le chat) ; son bouton le rouvre. Rouvert à la main pendant qu'elle est affichée, le volet MUST ne plus être
replié pour elle jusqu'à sa fermeture. Les autres applications, et le retour au salon, laissent le volet comme il
était.

#### Scenario: Dessin dans un panneau de 780 px
- **WHEN** Léa, le chat ouvert dans le volet, ouvre Dessin dans un panneau de 780 px, rouvre le chat, va au salon et
  revient à Dessin
- **THEN** le volet se replie à la première ouverture ; il reste ouvert au retour
