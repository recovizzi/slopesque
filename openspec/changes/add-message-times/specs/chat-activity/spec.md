## ADDED Requirements

### Requirement: Heure des messages
Le chat MUST montrer l'heure d'envoi des messages des joueurs (« 14:32 » : heures et minutes, au fuseau du navigateur
du joueur, l'heure posée par le serveur), **une fois par groupe**, sous le dernier message du groupe. Un **groupe** est
une suite de messages consécutifs d'un même joueur, chacun envoyé **moins de 5 minutes** après le précédent (4 min 59 s
: même groupe ; 5 min tout juste : nouveau groupe). Commencent aussi un nouveau groupe : un message d'un autre joueur,
une ligne du salon, un vote, un sondage continué dans le chat ou un changement de crédit social placé entre deux
messages, et un séparateur de période (un groupe ne passe jamais d'une période à l'autre). Les lignes du salon, les
votes, les sondages du chat et le crédit social n'ont pas d'heure. Quand un nouveau message rejoint le dernier groupe,
l'heure passe sous lui. L'heure ne porte jamais la date (les séparateurs de période la donnent) ; au survol, et au
clavier quand l'heure a le focus, l'infobulle de la bibliothèque (pas celle du navigateur) MUST donner la date et
l'heure complètes (« samedi 28 novembre 2026 à 14:32 »), au-dessus de l'heure et dans le panneau, à 360 px de large
comme à la largeur habituelle ; le lecteur d'écran MUST recevoir le même texte (description de l'heure). L'heure MUST
être un élément `<time>` portant l'instant exact (`datetime`). L'heure ne décale rien d'autre : réponses, réactions, images,
barre de réactions au survol restent à leur place. L'heure reste celle de l'**envoi** même après une modification
(`add-message-edit`) : un message modifié montre en plus, à sa fin, « (modifié à 14:35) », petit et gris, l'heure de la
modification écrite de la même façon, avec la même infobulle (date et heure complètes) et le même élément `<time>`.

#### Scenario: Trois messages d'affilée
- **WHEN** Léa écrit à 14:30, 14:32 puis 14:34
- **THEN** une seule heure, « 14:34 », sous le troisième message

#### Scenario: Cinq minutes tout juste
- **WHEN** Léa écrit à 14:30:00 puis à 14:35:00
- **THEN** deux groupes : « 14:30 » sous le premier message, « 14:35 » sous le second

#### Scenario: Un autre joueur répond
- **WHEN** Léa écrit à 14:30, Hugo à 14:31, puis Léa à 14:32
- **THEN** trois groupes, chacun avec son heure

#### Scenario: Survol de l'heure
- **WHEN** je survole « 14:34 »
- **THEN** une infobulle dit « samedi 28 novembre 2026 à 14:34 »

#### Scenario: Un message modifié
- **WHEN** Léa écrit à 14:34 puis modifie son message à 14:36
- **THEN** l'heure sous le groupe reste « 14:34 », et le message finit par « (modifié à 14:36) »

#### Scenario: L'heure au clavier
- **WHEN** j'atteins « 14:34 » avec Tab
- **THEN** la même infobulle s'affiche, le lecteur d'écran lit la date complète ; Échap la cache

### Requirement: Séparateurs de période
Le chat MUST placer une ligne de séparation horizontale, avec son libellé, avant la première ligne affichée de chaque
période, la première ligne de la liste comprise. Les périodes se comptent en **jours du calendrier** (au fuseau du
navigateur du joueur, l'heure du serveur corrigée du décalage mesuré) entre le jour de la ligne et aujourd'hui :
- 0 jour (ou un jour à venir : une horloge en retard) : « Aujourd'hui » ;
- 1 jour : « Hier » ;
- de 2 à 7 jours : « La semaine dernière » ;
- 8 jours ou plus : « Le mois dernier ».

Il n'y a pas d'autre libellé : le serveur supprime les messages de plus de 30 jours. Les libellés MUST suivre le
passage à minuit sans recharger le chat (les messages d'aujourd'hui passent sous « Hier »). Un séparateur n'est pas un
message : le bouton de retour en bas ne le compte pas.

#### Scenario: Un salon d'aujourd'hui
- **WHEN** toutes les lignes du chat datent d'aujourd'hui
- **THEN** un seul séparateur « Aujourd'hui », en tête de la liste

#### Scenario: Minuit
- **WHEN** Léa écrit à 23:59 hier puis à 00:00 aujourd'hui
- **THEN** « Hier » avant le premier message, « Aujourd'hui » avant le second, et deux groupes

#### Scenario: La limite de la semaine
- **WHEN** une ligne date de 7 jours et la suivante de 8 jours, en remontant
- **THEN** la plus récente est sous « La semaine dernière », la plus ancienne sous « Le mois dernier »

#### Scenario: Passage à minuit, le panneau ouvert
- **WHEN** le panneau reste ouvert de 23:58 à 00:02
- **THEN** le séparateur « Aujourd'hui » devient « Hier », et un message écrit à 00:01 arrive sous un nouveau
  séparateur « Aujourd'hui »
