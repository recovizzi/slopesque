## ADDED Requirements

### Requirement: Son des sites du Navigateur
Le son d'un site affiché dans le Navigateur SHALL être, avec l'**accès à tous les sites** (facultatif, déjà demandé
par le Navigateur), une source du lecteur : chaque cadre qui joue (le site, ou un cadre qu'il contient, comme une
vidéo intégrée), y compris un média que le site ne met jamais dans la page et qui démarre seul (`new Audio()` avec
`autoplay`, sans appel à `play()`, comme le lecteur de Deezer), avec le titre de ce qui joue (sa Media Session, sinon
le titre de la page, sinon le site) et le détail « Navigateur · site ». Le lecteur MUST pouvoir le mettre en pause,
le reprendre et en régler le volume sans toucher à la page visitée, ni au volume ou à la coupure que le site
affiche. Le cadre du site MUST être nommé `slp:web`, ce qui le rattache au Navigateur. **Sans** l'accès à tous les sites, rien ne MUST tourner dans les sites
pour le son : aucun lecteur pour le Navigateur, aucune demande depuis le lecteur. Un média hors de la page que le
site met en pause MUST rester une source en pause, que le lecteur peut reprendre, tant qu'il a de quoi jouer ; il
MUST la quitter quand il est vidé (`emptied`), fini (sans boucle), ou au-delà de quelques médias hors de la page en
pause (les plus anciens d'abord).

#### Scenario: Une vidéo dans le Navigateur
- **WHEN** Léa, l'accès aux sites accordé, lance une vidéo dans le Navigateur
- **THEN** au bout de 3 s le lecteur apparaît ; sa pause arrête la vidéo

#### Scenario: Sans l'accès aux sites
- **WHEN** Léa, sans l'accès aux sites, lance une vidéo dans le Navigateur
- **THEN** la vidéo joue, sans lecteur ; les paramètres disent que l'accès manque

#### Scenario: Le volume du site reste le sien
- **WHEN** le site a mis sa vidéo à 80 % et Léa met le volume général à 50
- **THEN** le site relit 80 %, le son sort plus bas

#### Scenario: Un son hors de la page qui démarre seul
- **WHEN** le site crée un `new Audio()` qu'il ne met jamais dans la page, met `autoplay` puis sa source (Deezer)
- **THEN** il est une source du lecteur, avec le titre de la page ; le lecteur apparaît au bout de 3 s

#### Scenario: Le site met en pause son son hors de la page
- **WHEN** le site met en pause ce son, puis Léa clique sur Lecture dans le lecteur
- **THEN** la source reste listée, en pause, puis le son reprend

#### Scenario: Le son hors de la page finit
- **WHEN** ce son arrive à sa fin (sans boucle), ou le site le vide
- **THEN** sa source quitte aussitôt « Ce qui joue »

### Requirement: Contenu protégé dans le Navigateur
Un site affiché dans le Navigateur SHALL pouvoir lire un contenu protégé (DRM : Widevine, un titre de Spotify, de
Deezer connecté, une vidéo de Netflix) : le cadre du site délègue `encrypted-media` et le cadre du panneau MUST le
déléguer aux cadres qu'il contient (`allow="… encrypted-media"` dans `panel-core.js`), comme le plein écran. Sans eux,
`navigator.requestMediaKeySystemAccess` échoue (`SecurityError`) et un tel contenu ne joue pas du tout. Cette
délégation MUST NOT ajouter de permission ni d'avertissement. Un site qui demande un compte reste hors de notre
portée (on ne s'y connecte jamais pour l'utilisateur).

#### Scenario: Une vidéo Widevine sans compte
- **WHEN** Léa ouvre dans le Navigateur la page d'essai Widevine de dash.js
  (`reference.dashif.org/dash.js/latest/samples/drm/widevine.html`)
- **THEN** la vidéo protégée joue avec le son, et le lecteur apparaît au bout de 3 s
