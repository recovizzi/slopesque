## ADDED Requirements

### Requirement: Les propositions gardées 30 jours
Une proposition (avec ses avis et la référence à ses images) MUST être gardée **30 jours** après sa publication
(`RETENTION.proposals`), comme les messages du chat, « pour rester dans la logique éphémère des données en base ». Le
serveur MUST lancer, **chaque heure** et avec la purge des messages (`purge:run` aussi), la suppression des propositions
de plus de 30 jours : leurs avis et références d'images partent en cascade, leur ligne du chat avec elles, leurs images
au balayage des médias qui suit (plus rien ne les montre). Une modification ne prolonge pas la durée. Le clic sur la
ligne du chat d'une proposition purgée (la ligne peut lui survivre quelques minutes) MUST montrer le lecteur avec
« Cette proposition n'est plus disponible. » ; l'état vide de l'application MUST dire « Les propositions restent 30
jours. ».

#### Scenario: Une proposition de 31 jours
- **WHEN** la purge horaire passe sur une proposition publiée il y a 31 jours, notée par deux joueurs et montrant une image
- **THEN** la proposition, ses avis et sa ligne du chat sont supprimés, l'image part au balayage suivant ; une proposition de 29 jours reste

#### Scenario: Le clic sur une ligne survivante
- **WHEN** Max clique la ligne du chat d'une proposition qui vient d'être purgée
- **THEN** le lecteur dit « Cette proposition n'est plus disponible. »
