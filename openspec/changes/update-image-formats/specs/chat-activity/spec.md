## ADDED Requirements

### Requirement: Coller une image dans le champ
Coller (Ctrl+V, ou le menu du navigateur) une **image** du presse-papiers dans le champ du chat MUST suivre la même
suite qu'un fichier déposé ou choisi : son aperçu au-dessus du champ, avec le choix « Sticker », « Image » ou
« Emoji », et les mêmes refus (format non pris en charge, fichier illisible). Un presse-papiers qui porte du **texte**
(même avec une image, comme une cellule de tableur copiée) MUST coller ce texte comme avant, sans image. Pendant la
modification d'un message, une image collée MUST être refusée comme une image déposée, par la même note sous le chat
(« Pendant une modification, seuls les emoji s'ajoutent : envoie l'image dans un nouveau message. »), sans rien
coller.

#### Scenario: Une capture d'écran collée
- **WHEN** un joueur fait une capture d'écran puis Ctrl+V dans le champ du chat
- **THEN** l'aperçu de la capture s'ouvre au-dessus du champ avec « Sticker », « Image » et « Emoji »

#### Scenario: Du texte et une image collés ensemble
- **WHEN** un joueur colle une cellule de tableur (le presse-papiers porte son texte et son image)
- **THEN** seul le texte s'écrit dans le champ ; aucune image n'est proposée

#### Scenario: Du texte collé
- **WHEN** un joueur colle un texte copié d'une page
- **THEN** le texte s'écrit dans le champ, comme avant
