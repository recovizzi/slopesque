## ADDED Requirements

### Requirement: Sources de son
Le panneau SHALL tenir la liste des **sources de son** de l'extension : chaque source a un identifiant, un
propriétaire (une application ou une activité : son icône, sa couleur et son nom viennent du registre), un titre (du
texte brut), un détail, un état (`playing`, `paused`, `ended`), le fait qu'elle fasse du son en ce moment (`audible`,
au niveau de la page : le volume général n'y change rien), le moment de son dernier passage en lecture, et deux
commandes (lecture, pause). Une application ou une activité MUST pouvoir s'inscrire, se mettre à jour et se retirer
par ce seul contrat ; le Navigateur s'y inscrit par le pont des sites (voir « Son des sites du Navigateur »). Une
source en pause MUST rester dans la liste tant que sa page ou son application est ouverte et qu'elle a de quoi
reprendre. Une source MUST quitter la liste **aussitôt** que sa page n'est plus là (une autre page dans le Navigateur,
rechargée ou non, le Navigateur ou le panneau fermé) ou qu'elle n'a plus rien à reprendre (le site a retiré ou vidé
son média) ; le lecteur suit alors sa propre règle des 20 s. Aucune source ne survit au panneau qui la liste, et le
panneau d'un onglet MUST garder les sources de ses cadres quel que soit le nombre de panneaux ouverts ailleurs.

#### Scenario: Une source en pause reste
- **WHEN** Léa met en pause la vidéo du Navigateur
- **THEN** la source reste dans « Ce qui joue », en pause, et peut être reprise

#### Scenario: Fermer retire la source
- **WHEN** Léa ferme le Navigateur
- **THEN** son contenu s'arrête et sa source disparaît de la liste

#### Scenario: Changer de page retire la source
- **WHEN** la vidéo du Navigateur joue et Léa va sur une autre page du site, avec ou sans rechargement (un site d'une
  seule page qui vide son lecteur)
- **THEN** la source quitte aussitôt « Ce qui joue » ; si rien d'autre ne joue, le lecteur part 20 s plus tard

#### Scenario: Le site retire son média
- **WHEN** le site retire de la page la vidéo qui jouait
- **THEN** la source quitte aussitôt la liste (rien de « fini » n'y reste)

#### Scenario: Le panneau ouvert dans plusieurs onglets
- **WHEN** Léa a le panneau ouvert dans deux onglets et change de page dans le Navigateur de l'un d'eux
- **THEN** la source part de ce panneau de même ; l'autre panneau ne l'a jamais listée

#### Scenario: Panneau fermé puis rouvert
- **WHEN** Léa ferme le panneau pendant que la vidéo du Navigateur joue, puis le rouvre
- **THEN** aucune source d'avant n'est listée ; une page que le Navigateur rouvre ne compte que si elle joue de nouveau

### Requirement: Lecteur dans l'en-tête
Le titre de l'en-tête (« Slopesque » ou « Slopesque (dev) », avec le logo) SHALL, quand une source fait du son **sans
interruption depuis plus de 3 s**, sortir par la gauche, **puis** le lecteur entrer à sa place (une transition
**séquentielle**, environ 180 ms par temps ; un fondu sous `prefers-reduced-motion`). Un son plus court (un bruitage)
MUST NOT montrer le lecteur. Le lecteur MUST rester tant qu'une source est en lecture, même le son coupé, et partir
**20 s** après qu'aucune source n'est plus en lecture (en pause, finie ou retirée), par la transition inverse (le
lecteur sort, puis le titre revient) ; une source qui reprend pendant ces 20 s le garde. Pendant les 20 s, un **trait
fin** sous la pastille MUST raccourcir jusqu'au départ. Le réglage « Afficher le lecteur dans l'en-tête » décoché, le
titre reste toujours.

#### Scenario: Plus de 3 s de son
- **WHEN** la vidéo du Navigateur joue depuis plus de 3 s
- **THEN** le titre glisse vers la gauche et disparaît, puis le lecteur sort du bord gauche à sa place

#### Scenario: Un bruitage
- **WHEN** un site joue un son de 1 s
- **THEN** le titre reste ; aucun lecteur

#### Scenario: Pause puis départ
- **WHEN** Léa met la vidéo en pause et ne la reprend pas
- **THEN** le trait sous le lecteur raccourcit pendant 20 s, puis le lecteur sort et le titre revient

#### Scenario: Fermer l'unique source
- **WHEN** Léa ferme le Navigateur pendant que la vidéo joue
- **THEN** le lecteur attend les 20 s (son trait) avant de partir

#### Scenario: Son coupé
- **WHEN** Léa coupe le son pendant que la vidéo joue
- **THEN** le lecteur reste, sans trait

### Requirement: La pastille du lecteur
Le lecteur SHALL être une pastille (≈ 95 px) de gauche à droite : les **barres du son** (animées tant que ça joue,
immobiles en pause, grises le son coupé), **Lecture/Pause** (un seul bouton qui alterne ; Lecture en couleur
d'accent), le **haut-parleur** (deux ondes, une seule sous 50 %, barré en rouge coupé) ; dans un panneau étroit, sans ses barres. Pause MUST mettre en pause
toutes les sources en lecture ; Lecture, quand tout est en pause, MUST relancer **seulement la source démarrée le plus
récemment**. Clavier : Espace et Entrée sur les boutons, **M** coupe ou rétablit le son tant que le focus est dans le
lecteur.

#### Scenario: Pause et lecture
- **WHEN** Léa clique sur Pause du lecteur, puis sur Lecture
- **THEN** la vidéo s'arrête, puis reprend

#### Scenario: Deux sources en pause
- **WHEN** deux sources sont en pause et Léa clique sur Lecture
- **THEN** seule la plus récemment démarrée reprend

#### Scenario: Touche M
- **WHEN** le focus est sur Pause et Léa appuie sur M
- **THEN** le son de Slopesque est coupé

### Requirement: Ce qui joue
Au survol de Lecture/Pause (ou ↓ sur ce bouton au clavier), un panneau **« Ce qui joue »** SHALL s'ouvrir sous la
pastille, **même avec une seule source** : chaque source avec l'icône et la couleur de son application, son titre et
son détail (« Navigateur · site », « en pause »), ses barres quand elle joue et son bouton Lecture ou Pause ; en bas,
« Tout mettre en pause ». Il MUST se fermer quand le pointeur le quitte (après un court délai), par Échap ou par un
clic ailleurs.

#### Scenario: Une source
- **WHEN** Léa survole Pause pendant que la vidéo joue
- **THEN** « Ce qui joue » montre la vidéo avec l'icône du Navigateur, son titre et « Navigateur · site.test », et son
  bouton Pause

#### Scenario: Reprendre depuis le menu
- **WHEN** la vidéo est en pause et Léa clique sur son bouton Lecture dans le menu
- **THEN** elle reprend

### Requirement: Volume général
Un **seul volume** SHALL régler tout le son de l'extension (les sites du Navigateur, les applications, les
activités) ; il MUST être gardé sur l'appareil, avec la coupure. Le volume d'un site est **virtuel** : le site relit sa
propre valeur, le son sort à `volume du site × général`. Le clic sur le haut-parleur MUST couper le son et **garder le
volume d'avant** pour le rétablir. Au survol du haut-parleur (ou à son focus au clavier), une **jauge verticale** SHALL
se dérouler sous lui : une seule ligne, le niveau depuis le bas dans la couleur du texte (blanc en sombre, encre en
clair), le reste gris, **sans poignée**, qui **grossit à l'approche du pointeur** ; la valeur au-dessus. Le son coupé,
la valeur MUST être **en rouge** (jamais le mot « coupé »). On MUST pouvoir changer le volume par un clic, un glissé,
**la molette** au survol de la jauge, et ↑/↓ au clavier ; **changer le volume rétablit le son** avec la nouvelle
valeur.

#### Scenario: Baisser le volume
- **WHEN** Léa met la jauge à 50
- **THEN** le son de la vidéo baisse ; la vidéo relit toujours son propre volume

#### Scenario: Couper puis rétablir
- **WHEN** Léa, à 70, clique sur le haut-parleur, puis de nouveau
- **THEN** le son est coupé, la valeur 70 en rouge ; puis le son revient à 70

#### Scenario: La molette rétablit
- **WHEN** le son est coupé et Léa tourne la molette vers le haut au-dessus de la jauge
- **THEN** le volume monte d'un pas et le son revient

#### Scenario: Gardé sur l'appareil
- **WHEN** Léa a mis le volume à 40 et rouvre le panneau
- **THEN** le volume est à 40

### Requirement: Haut-parleur sur la bulle d'une application
La bulle de l'en-tête d'une application qui a une source **en lecture** SHALL porter un petit haut-parleur, aussi
quand l'application est cachée derrière le salon ; passer au salon MUST NOT mettre le son en pause.

#### Scenario: Le salon devant
- **WHEN** Léa passe du Navigateur au Salon pendant que la vidéo joue
- **THEN** la vidéo continue, la bulle du Navigateur porte un petit haut-parleur

### Requirement: Réglages du son
Paramètres → Extension SHALL avoir une section **« Son de Slopesque »**, toujours disponible : la **jauge couchée**
avec le bouton de coupure et sa valeur (« 70 % », en rouge le son coupé) ; **« Afficher le lecteur dans l'en-tête »**
(coché par défaut) ; l'**état de l'accès aux sites** (« Accès aux sites accordé », ou un bouton pour l'accorder) ;
**« Effets sonores des jeux (bientôt) »**, grisé. Une commande du navigateur **« Couper le son de Slopesque »**, sans
touche par défaut, MUST couper ou rétablir le son.

#### Scenario: Les réglages
- **WHEN** Léa ouvre Paramètres → Extension
- **THEN** elle voit la section « Son de Slopesque » avec le volume, la case du lecteur cochée, l'état de l'accès et
  les effets des jeux grisés

#### Scenario: Lecteur masqué
- **WHEN** Léa décoche « Afficher le lecteur dans l'en-tête » et une vidéo joue
- **THEN** le titre reste ; le son se règle dans les paramètres

#### Scenario: Raccourci choisi
- **WHEN** Léa a donné une touche à « Couper le son de Slopesque » et l'utilise
- **THEN** le son de Slopesque est coupé ; la même touche le rétablit
