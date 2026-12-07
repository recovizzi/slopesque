## REMOVED Requirements

### Requirement: Activité Sondage
**Reason**: le Sondage n'est plus une activité du salon : c'est une application personnelle dont les sondages vont dans
le chat (« Sondage envoyé dans le chat »).
**Migration**: un salon resté sur le Sondage repasse au Chat (migration `0009_remove_poll_activity`) ; pour sonder le
salon, ouvrir l'application Sondage depuis le lanceur.

### Requirement: Préparation du sondage dans la zone de jeu
**Reason**: plus de scène du Sondage ; la même composition se fait dans le compositeur de l'application (« Compositeur
du Sondage »).
**Migration**: aucune donnée ; le compositeur garde les types, l'ajout et le retrait des choix et l'aperçu du
gradient.

### Requirement: Temps de réponse du sondage
**Reason**: le temps de réponse n'est plus un réglage de l'onglet Partie : chaque sondage du chat porte sa durée,
choisie à l'envoi, et se ferme selon « Fin d'un sondage du chat ».
**Migration**: les réglages enregistrés du Sondage (`rules.poll`) sont effacés par la migration
`0009_remove_poll_activity`.

### Requirement: Égalité départagée par l'hôte
**Reason**: un sondage du chat est départagé par la réponse de son auteur (« Fin d'un sondage du chat »), dit
« Départagé par l'auteur » dans sa carte ; plus d'« Avantage hôte ».
**Migration**: aucune.

### Requirement: Sondage continué dans le chat
**Reason**: plus d'activité pour laisser un sondage ouvert au changement d'activité.
**Migration**: les sondages déjà continués dans le chat restent des sondages du chat : lisibles, réarmés au démarrage
du serveur, fermés à leur heure (leur hôte pour auteur, un minimum de 1).

## MODIFIED Requirements

### Requirement: Réponses
En choix définis, chaque votant MUST choisir un des choix ; en choix libre, écrire une réponse ; en gradient, placer
un point sur le curseur (2 propositions) ou dans la forme (3 ou plus). Une réponse validée ne MUST plus changer.
Le serveur MUST refuser (« Réponse invalide. ») toute autre réponse : un numéro hors des choix, une réponse libre vide
ou de plus de 60 signes, un point hors du curseur ou hors de la forme (à 0,01 près, l'arrondi du point placé).
L'auteur d'un sondage MUST pouvoir y répondre comme tout membre du salon.

#### Scenario: L'auteur répond
- **WHEN** Léa, l'auteur du sondage, coche « Islande » et valide
- **THEN** sa réponse compte comme celle des autres membres

### Requirement: Résultats secrets ou nominatifs
L'auteur MUST pouvoir choisir à l'envoi si les résultats de son sondage sont secrets (« Résultats secrets » du
compositeur). S'ils ne le sont pas, survoler un résultat (barre, réponse libre, point du gradient) MUST montrer le nom
des joueurs qui l'ont donné ; s'ils le sont, aucun nom ni couleur de joueur n'apparaît dans les résultats.

#### Scenario: Survol
- **WHEN** les résultats ne sont pas secrets et qu'un joueur survole la barre « Japon »
- **THEN** une bulle affiche « Toi, Léa »

### Requirement: Image d'un choix défini
En « Choix définis », l'auteur MUST pouvoir donner à chaque choix une image, facultative : un choix peut en avoir une
sans que les autres en aient. Un « + » sur la ligne du choix MUST proposer Image (l'explorateur de fichiers), GIF (la
fenêtre GIF), Sticker (les stickers du salon, ou un message s'il n'y en a pas) et Emoji (écrit dans le texte du choix,
là où est le curseur) ; glisser une image sur la ligne MUST la lui donner. Un choix MUST avoir un texte ou une image
(un choix sans texte s'affiche « Choix n »). L'image MUST pouvoir être retirée, et MUST s'afficher au-dessus du texte
dans les réponses et en vignette dans les barres de résultats (les lignes sans image restent alignées).

#### Scenario: Un choix sur quatre avec une image
- **WHEN** Léa glisse une photo sur la ligne « Canada » et envoie le sondage
- **THEN** le choix « Canada » montre la photo au-dessus de son texte, les autres choix restent sans image

#### Scenario: Un GIF sur un choix
- **WHEN** Léa clique le « + » du choix « Brésil » puis « GIF » et choisit un GIF
- **THEN** le GIF devient l'image du choix « Brésil » (et passe dans ses GIF récents)

### Requirement: Sondage envoyé dans le chat
**N'importe quel joueur** du salon MUST pouvoir envoyer un sondage directement dans le chat, sans changer l'activité
du salon : sa question, son type (choix définis, chacun avec une image facultative — image, GIF, sticker du salon ou
emoji — ; choix libre ; gradient entre 2 propositions ; gradient 2D de 3 à 8 coins), une question et des choix
remplis (2 au moins), et ses réglages propres : **durée** (3 min, 5 min, 15 min, 30 min, 1 h ou 3 h), **résultats
secrets** ou nominatifs, **minimum de votes**. Le serveur MUST écrire lui-même le message, au nom de son auteur.
Plusieurs sondages MUST pouvoir être ouverts en même temps, y compris plusieurs du même auteur ; un joueur ne MUST pas
en envoyer plus de 5 par minute (« Doucement : trop de sondages. »). Le Sondage n'est pas une activité du salon : il
ne figure ni dans « Choisir l'activité » ni dans `/activity`.

#### Scenario: Un joueur qui n'est pas l'hôte
- **WHEN** Léa, qui n'est pas l'hôte, envoie « On mange où ? » pendant que le salon joue au Tarot
- **THEN** le chat montre la carte « Sondage de Léa · Choix définis », le Tarot continue

#### Scenario: Deux sondages ouverts
- **WHEN** Léa envoie un deuxième sondage alors que le premier est encore ouvert
- **THEN** les deux cartes sont ouvertes, chacune avec son temps et ses réponses

#### Scenario: Plus d'activité Sondage
- **WHEN** l'hôte tape `/activity sondage`
- **THEN** la commande est refusée (« Activité inconnue ») et l'activité du salon ne change pas

### Requirement: Compositeur du Sondage
Le Sondage MUST se préparer dans un compositeur autonome (l'application Sondage) : la question, le type, les choix et
leurs images, les propositions du gradient et son aperçu, puis un bloc **« Envoi dans le chat »** : la **durée**, le
**minimum de votes** (−, champ, + ; « sur N joueurs » ; aide « Par défaut : la moitié des 5 joueurs en ligne. En
dessous, le sondage n'est pas validé. ») et **« Résultats secrets »**. Le bouton **« Envoyer dans le chat »** MUST
porter son résumé (« Ouvert 5 min dans le chat · validé à partir de 3 votes »). Après l'envoi, le formulaire MUST
repartir à zéro (question, choix, images, minimum par défaut), en gardant **la durée et le secret** tant que le
compositeur reste ouvert ; leurs valeurs de départ MUST être **5 min** et **nominatif**.

#### Scenario: Envoyer deux sondages de suite
- **WHEN** Léa choisit 15 min et « Résultats secrets », envoie un sondage, puis en écrit un autre
- **THEN** le deuxième part aussi pour 15 min, secret, avec une question et des choix vides au départ

#### Scenario: Réglages de départ
- **WHEN** Léa ouvre l'application Sondage pour la première fois
- **THEN** le bloc « Envoi dans le chat » montre 5 min, « Résultats secrets » décoché et le minimum par défaut
