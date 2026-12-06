## ADDED Requirements

### Requirement: Éditeur réutilisable par profil
L'éditeur du Texte riche SHALL être un composant que plusieurs applications montent, configuré par un profil : le
titre facultatif ou obligatoire, l'usage des images envoyées, les mentions spéciales (`@everyone`, `@activity`)
permises ou non, les mots de l'action principale et de l'aperçu. Son hôte MUST dire où il garde son brouillon, fournir
son action (l'envoi est le sien) et peut poser un bandeau. L'application Texte riche MUST le monter avec un profil qui
garde son comportement à l'identique (titre facultatif, images du chat, mentions spéciales, « Envoyer dans le chat ») ;
l'application Propositions avec le sien (titre obligatoire, images des propositions, sans mentions spéciales,
« Publier »).

#### Scenario: Texte riche inchangé
- **WHEN** Léa écrit, envoie et modifie un document dans Texte riche après ce changement
- **THEN** tout se passe comme avant : titre facultatif, « Envoyer dans le chat », brouillon gardé, modification 15 min

#### Scenario: Même éditeur dans Propositions
- **WHEN** Léa écrit une proposition
- **THEN** elle a les mêmes outils (styles, listes, tableaux, médias, mentions des membres, « Modifier dans Dessin »)

### Requirement: Action principale grisée avec sa raison
Le bouton de l'action principale de l'éditeur (« Envoyer dans le chat », « Enregistrer », « Publier ») SHALL être
**grisé** quand elle ne peut pas être faite, en restant dans l'ordre du clavier, sa bulle disant pourquoi.

#### Scenario: Document vide
- **WHEN** le brouillon de Texte riche est vide
- **THEN** « Envoyer dans le chat » est grisé et sa bulle dit « Le document est vide. »
