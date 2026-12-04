## ADDED Requirements

### Requirement: Créations de cartes en console
La console d'admin MUST offrir `decks <nom>` (les comptes dont le pseudo actuel ou passé correspond, et pour chacun ses
créations de l'application Paquets de cartes : identifiant, sorte, nom, nombre d'images et poids — pour un jeu de noms
de robots, ses noms —, date) et
`decks:delete <id>` (confirmée, sauf `--yes`) : la création est supprimée, ses images ne sont plus montrées que par une
donne en cours, et les salons qui la montraient reviennent au **Classique** à leur donne suivante. Chaque commande
écrit sa ligne au journal d'admin.

#### Scenario: Retirer un dos choquant
- **WHEN** l'admin lance `decks Léa`, repère l'identifiant du dos signalé, puis `decks:delete <id>` et confirme
- **THEN** le dos n'existe plus, et la table qui le montrait reprend le dos Classique à la donne suivante
