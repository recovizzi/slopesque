## MODIFIED Requirements

### Requirement: Sondage continué dans le chat
Quand l'activité change alors qu'un sondage de l'activité est encore ouvert, il MUST ne pas être perdu : il MUST
devenir un **sondage du chat** comme un sondage envoyé depuis l'application (voir « Sondage envoyé dans le chat »),
avec sa question, ses choix (et leurs images), son temps restant et les réponses déjà données ; son **auteur** est
l'hôte qui l'a publié, son minimum de votes 1. Sa carte ne MUST rien dire du changement d'activité (texte neutre, le
même que pour tout sondage du chat). Tout sondage du chat MUST survivre à un redémarrage du serveur (il est gardé avec
son message, et se ferme à son heure même si personne n'est revenu dans le salon) ; le Sondage de l'activité, lui,
repart d'une feuille blanche.

#### Scenario: Changer d'activité pendant un sondage
- **WHEN** l'hôte passe au Tarot alors que « On mange où ? » est ouvert depuis 2 min sur 5
- **THEN** le chat montre le sondage, encore ouvert 3 min, « Sondage de Hugo » ; Léa y choisit « Pizza » et valide ;
  à la fin, les résultats s'affichent dans ce message

## ADDED Requirements

### Requirement: Sondage envoyé dans le chat
**N'importe quel joueur** du salon MUST pouvoir envoyer un sondage directement dans le chat, sans changer l'activité
du salon : sa question, son type (choix définis, chacun avec une image facultative — image, GIF, sticker du salon ou
emoji — ; choix libre ; gradient entre 2 propositions ; gradient 2D de 3 à 8 coins), avec la même validation et les
mêmes images que la publication de l'activité, et ses réglages propres : **durée** (3 min, 5 min, 15 min, 30 min, 1 h
ou 3 h), **résultats secrets** ou nominatifs, **minimum de votes**. Le serveur MUST écrire lui-même le message, au nom
de son auteur. Plusieurs sondages MUST pouvoir être ouverts en même temps, y compris plusieurs du même auteur ; un
joueur ne MUST pas en envoyer plus de 5 par minute (« Doucement : trop de sondages. »).

#### Scenario: Un joueur qui n'est pas l'hôte
- **WHEN** Léa, qui n'est pas l'hôte, envoie « On mange où ? » pendant que le salon joue au Tarot
- **THEN** le chat montre la carte « Sondage de Léa · Choix définis », le Tarot continue

#### Scenario: Deux sondages ouverts
- **WHEN** Léa envoie un deuxième sondage alors que le premier est encore ouvert
- **THEN** les deux cartes sont ouvertes, chacune avec son temps et ses réponses

### Requirement: Minimum de votes
Un sondage du chat MUST porter un **minimum de votes** pour être **validé**, fixé à l'envoi : par défaut la **moitié
des joueurs en ligne, arrondie au-dessus** (l'auteur compris), au plus le nombre de **membres actifs** du salon, au
moins 1 ; un minimum choisi par l'auteur MUST être borné de même. Est **actif** un membre connecté, ou vu pour la
dernière fois il y a **moins de 7 jours** ; un membre absent depuis plus d'une semaine n'est pas compté. Le vote de
l'auteur compte. Le minimum **ne ferme jamais** le sondage : il le marque seulement validé. Fermé avec au moins ce
nombre de réponses, le sondage est **validé** ; en dessous, il MUST être fermé quand même (à son échéance, ou par son
auteur), ses résultats visibles, marqué **non validé** (« Il a manqué des votes : 2 sur 4 »).

#### Scenario: Minimum par défaut
- **WHEN** 5 joueurs sont en ligne dans un salon de 6 membres et Léa envoie un sondage sans toucher au minimum
- **THEN** son minimum est 3

#### Scenario: Minimum borné aux membres actifs
- **WHEN** un salon compte 6 membres dont 2 absents depuis plus de 7 jours, et Léa demande un minimum de 6
- **THEN** son minimum est 4

#### Scenario: Échéance sous le minimum
- **WHEN** un sondage au minimum 4 arrive à la fin de son temps avec 2 réponses
- **THEN** il se ferme, ses résultats s'affichent et la carte dit « non validé : il a manqué des votes (2 sur 4) »

### Requirement: Fin d'un sondage du chat
Un sondage du chat MUST se fermer à la fin de son temps, quand **tous les votants attendus** ont répondu, ou quand
son **auteur** clique « Terminer le sondage » ; ni l'hôte du salon ni un autre joueur ne MUST pouvoir le terminer.
Les **votants attendus** sont les membres **actifs** du salon (connectés, ou vus il y a moins de 7 jours), **l'auteur
compris**, spectateurs compris ; un membre qui se reconnecte alors que le sondage est ouvert devient attendu et peut y
répondre. Atteindre le minimum de votes ne le ferme **pas**. Chacun MUST répondre une seule fois, sans changer sa
réponse. Une égalité pour la première place MUST être **départagée par la réponse de l'auteur** (en gradient : la
proposition à égalité la plus proche de son point), dit « Départagé par l'auteur » ; sans réponse de l'auteur parmi
les ex æquo, « Égalité ».

#### Scenario: L'hôte ne termine pas le sondage d'un autre
- **WHEN** l'hôte du salon essaie de terminer le sondage de Léa
- **THEN** il est refusé ; seule Léa voit « Terminer le sondage »

#### Scenario: Le minimum atteint ne ferme pas
- **WHEN** 3 des 4 membres actifs ont répondu, le minimum étant 3
- **THEN** le sondage est validé mais reste ouvert ; il se ferme quand le 4e répond, ou à son échéance

#### Scenario: Un membre absent depuis plus d'une semaine n'est pas attendu
- **WHEN** 3 membres sont actifs et un quatrième est absent depuis 8 jours ; les 3 répondent
- **THEN** le sondage se ferme aussitôt

#### Scenario: Un membre qui revient est attendu
- **WHEN** ce quatrième membre se reconnecte alors que le sondage est ouvert
- **THEN** il est attendu et peut répondre ; le sondage se ferme quand il a répondu

#### Scenario: L'auteur départage
- **WHEN** « Pizza » et « Sushi » ont 2 réponses chacune et Léa, l'auteur, a répondu « Sushi »
- **THEN** « Sushi » est numéro 1, « Départagé par l'auteur »

### Requirement: Carte du sondage dans le chat
La carte d'un sondage du chat MUST montrer dès l'ouverture : sa question, « Ton sondage » ou « Sondage de <auteur> »
et son type, son temps restant, et **tous ses réglages en pastilles** : sa durée, « Nominatif » ou « Résultats
secrets », « Minimum N votes ». Ouvert, une **jauge** MUST montrer l'avancée vers le minimum (« 2 / 4 votes pour
valider · 5 attendus ») et, hors résultats secrets, **qui a répondu** (pastilles des joueurs, pas leur réponse) ;
en résultats secrets, seulement le nombre. Les résultats secrets MUST cacher **qui a voté**, ouvert comme fermé, pour
tout le monde, **l'auteur compris** : ni pastilles, ni noms (infobulles comprises), ni identifiants dans ce que le
serveur envoie (vues, événements, historique) ; seule ma propre réponse m'est rendue. Après ma réponse, **ma réponse** MUST rester visible dans la carte (mon
choix coché, mon texte, mon point) jusqu'aux résultats. « Terminer le sondage » MUST n'apparaître que pour son auteur.
Fermé, la carte MUST montrer les résultats selon le type et « validé (minimum N atteint) » ou « non validé : il a
manqué des votes (n sur N) », la pastille du minimum en vert une fois atteint.
Au clavier : les choix MUST être des boutons radio (`role="radio"`, `aria-checked`) ; le gradient MUST se régler aux
**flèches** (le point reste dans la forme ; sur le curseur, gauche et droite), **Entrée** valide, sa valeur dite au
lecteur d'écran (`aria-valuetext` : la proposition la plus proche et sa part). À 360 px de large, la carte d'un
gradient 2D à 8 propositions aux noms longs MUST rester lisible, sans débordement ni chevauchement.

#### Scenario: Ma réponse reste visible
- **WHEN** Léa coche « Japonais » et valide
- **THEN** sa carte garde « Japonais » coché et dit « Réponse envoyée », sans montrer les réponses des autres

#### Scenario: Point au clavier
- **WHEN** Léa met le focus sur un gradient 2D, appuie 3 fois sur → puis sur Entrée
- **THEN** son point est placé à droite du centre puis envoyé

### Requirement: Compositeur du Sondage
Le Sondage MUST pouvoir se préparer hors de l'activité, dans un compositeur autonome (l'application Sondage) : la même
composition que l'activité (question, type, choix et leurs images, propositions du gradient et son aperçu), puis un
bloc **« Envoi dans le chat »** : la **durée**, le **minimum de votes** (−, champ, + ; « sur N joueurs » ; aide « Par
défaut : la moitié des 5 joueurs en ligne. En dessous, le sondage n'est pas validé. ») et **« Résultats secrets »**.
Le bouton **« Envoyer dans le chat »** MUST porter son résumé (« Ouvert 5 min dans le chat · validé à partir de 3
votes »). Après l'envoi, le formulaire MUST repartir à zéro (question, choix, images, minimum par défaut), en gardant
**la durée et le secret** tant que le compositeur reste ouvert ; leurs valeurs de départ MUST être les réglages
actuels du Sondage de l'hôte (Profil → Partie).

#### Scenario: Envoyer deux sondages de suite
- **WHEN** Léa choisit 15 min et « Résultats secrets », envoie un sondage, puis en écrit un autre
- **THEN** le deuxième part aussi pour 15 min, secret, avec une question et des choix vides au départ

### Requirement: Réordonner les choix
Dans le compositeur, chaque choix (ou proposition du gradient) MUST avoir à **gauche** une **poignée** (icône de prise)
pour le saisir et le monter ou le descendre : au pointeur (souris, tactile) la ligne suit le doigt et les autres
glissent doucement pour lui faire place. Au clavier, la poignée MUST être un bouton focalisable (« Déplacer le choix »)
dont **↑ / ↓** (ou Alt + ↑ / ↓) déplacent la ligne d'un cran, le focus restant sur elle, le nouveau rang annoncé au
lecteur d'écran (« Choix 2 sur 4 »). Les images d'un choix MUST le suivre ; l'ordre choisi est celui du sondage envoyé.

#### Scenario: Réordonner au clavier
- **WHEN** Léa met le focus sur la poignée du choix 3 et appuie sur ↑
- **THEN** ce choix, son image comprise, devient le choix 2 et la poignée garde le focus

### Requirement: Défilement discret du compositeur
La page de l'application Sondage MUST défiler verticalement avec une **barre fine et discrète**, la même que celle des
applications ouvertes du panneau (sa piste invisible, son pouce fin) ; le défilement natif (molette, pavé tactile,
clavier, tactile) MUST rester inchangé.

#### Scenario: Défiler la page du Sondage
- **WHEN** le formulaire dépasse la hauteur du panneau et Léa fait tourner la molette
- **THEN** la page défile comme avant, une fine barre indiquant sa position, sans barre native épaisse
