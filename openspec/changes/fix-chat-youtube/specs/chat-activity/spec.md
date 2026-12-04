## MODIFIED Requirements

### Requirement: Aperçu des liens
Sous un message, le **premier lien** MUST avoir un **aperçu** quand son site en donne un, en plus du lien : une carte
(nom du site, titre en lien, description sur 3 lignes au plus, petite image) ou, pour une vidéo, sa vignette avec un
bouton de lecture ; un clic MUST lancer le lecteur **dans le message**, jamais avant ce clic. Sans aperçu, le lien reste
un lien. L'aperçu MUST être lu par le **serveur** (balises Open Graph, cartes Twitter, oEmbed pour une liste de sites :
YouTube, Twitch, Vimeo, Spotify, SoundCloud…) au premier envoi du lien, gardé une semaine avec son image (voir
Conservation des images du chat), et le même pour tous les joueurs : aucun joueur ne contacte le site avant de cliquer.
La lecture côté serveur MUST être sûre : `http`/`https` seulement, pas d'adresse interne (IP privée, `localhost`, après
chaque redirection), 3 s et 1 Mo au plus, 3 redirections au plus.

**Le lecteur YouTube** MUST marcher sans compte Google : YouTube exige que la page qui intègre son lecteur s'identifie
(en-tête `Referer`), ce qu'une page d'extension ne fait pas. Le lecteur (`youtube-nocookie.com`, sans cookie avant la
lecture) MUST donc être mis dans une **page du serveur du salon** (`/embed/youtube/<identifiant>`, l'identifiant
vérifié), elle-même dans le message ; l'aperçu donne l'identifiant de la vidéo, jamais une adresse. Un clic sur la
vignette MUST lancer la vidéo avec le son.

**Un seul lecteur** du chat joue à la fois : en lancer un autre ferme le précédent. Le lecteur MUST **survivre** à la
bulle : quand le message n'est plus affiché (tiroir du chat fermé, autre onglet du tiroir, chat passé de la scène au
tiroir ou l'inverse), la vidéo continue, cachée ; quand le message revient, le lecteur y revient **sans recharger**
(là où le navigateur le permet : Chrome 133, Firefox 144). Un bouton **« Fermer la vidéo »** sur la bulle MUST arrêter
le lecteur et rendre la vignette. Le lecteur MUST se fermer aussi quand on quitte le salon ou que son message disparaît,
et **de lui-même après 10 minutes sans lecture** (en pause, finie, ou jamais partie ; affiché ou caché), pour qu'un
lecteur oublié ne reste pas ouvert indéfiniment.
Le lecteur MUST être une **source de son** (voir la spec `sound`, « Lecteur YouTube du chat »).

#### Scenario: Une page avec aperçu
- **WHEN** un joueur envoie « fr.wikipedia.org/wiki/Tarot »
- **THEN** une carte Wikipédia apparaît sous le message, avec titre, description et image

#### Scenario: Une vidéo
- **WHEN** un joueur envoie un lien YouTube et un autre, sans compte Google, clique sur la vignette
- **THEN** la vidéo se lit dans le message avec le son, pour lui seul, sans « Erreur 153 »

#### Scenario: Le tiroir fermé
- **WHEN** Léa, dans une partie, lance une vidéo du chat puis ferme le tiroir ou passe sur l'onglet Classement
- **THEN** le son continue ; revenue sur le Chat, elle retrouve la vidéo dans le message, là où elle en est

#### Scenario: Une autre vidéo
- **WHEN** une vidéo du chat joue et Léa lance celle d'un autre message
- **THEN** la première s'arrête et redevient une vignette ; seule la seconde joue

#### Scenario: Fermer la vidéo
- **WHEN** Léa clique « Fermer la vidéo » sur la bulle
- **THEN** la vidéo s'arrête, la vignette revient, et la vidéo quitte « Ce qui joue »

#### Scenario: Oubliée en pause
- **WHEN** Léa met la vidéo du chat en pause (depuis la bulle ou l'en-tête) et ne la relance pas pendant 10 minutes
- **THEN** le lecteur se ferme seul : la vignette revient et la vidéo quitte « Ce qui joue » ; relancée avant, le
  compte repart de zéro à la pause suivante

#### Scenario: Un message d'avant la correction
- **WHEN** Léa lance la vidéo d'un message envoyé avant ce changement (son aperçu gardé)
- **THEN** elle se lit de même

#### Scenario: Un site sans aperçu
- **WHEN** un joueur envoie « example.org/regles »
- **THEN** le message montre le lien, sans carte
