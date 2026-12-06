## ADDED Requirements

### Requirement: Échap, une règle pour les pièces superposées
Les pièces superposées SHALL se partager Échap par une règle : toute pièce de la bibliothèque qui se ferme sur Échap
(`Modal`, `Popover` et son `Menu`, `Floating`, `Lightbox`, `useDismiss`) MUST le faire par un écouteur unique sur le
document, qui s'exécute avant celui du panneau (sur
`window`). Il MUST donner la touche à la pièce ouverte en dernier, et à elle seule, puis la marquer traitée : le
panneau, une pièce dessous et tout écouteur qui vérifie `defaultPrevented` ne la voient plus. Une touche déjà traitée
par un écouteur du document qui a couru avant (infobulle, liste de suggestions) MUST rester à lui. Le panneau MUST se
fermer sur Échap seulement quand aucune pièce superposée ne l'a prise.

#### Scenario: Un menu ouvert dans le Dessin
- **WHEN** le menu « ⋯ » d'un calque est ouvert et un joueur appuie sur Échap
- **THEN** le menu se ferme ; le panneau et l'éditeur restent ouverts

#### Scenario: Deux pièces l'une sur l'autre
- **WHEN** une fenêtre flottante est ouverte sur une `Modal` et un joueur appuie sur Échap
- **THEN** la fenêtre flottante se ferme, la `Modal` reste ouverte ; un second Échap ferme la `Modal`

#### Scenario: Rien d'ouvert
- **WHEN** aucune pièce superposée n'est ouverte et un joueur appuie sur Échap
- **THEN** le panneau réagit comme avant (fenêtre du code, réglages, ou fermeture du panneau intégré)
