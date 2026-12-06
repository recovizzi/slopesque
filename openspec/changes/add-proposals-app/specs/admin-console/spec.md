## ADDED Requirements

### Requirement: Modération des propositions
La console d'admin SHALL offrir `proposals:list <clé du salon>` (id, titre, auteur, date, nombre d'avis) et
`proposals:delete <id> [--yes]` : la suppression, à tout moment, d'une proposition avec ses avis et sa ligne de
publication du chat, ses images libérées, confirmée sauf `--yes`, inscrite au journal d'admin ; le salon joué la voit
disparaître en direct.

#### Scenario: Après les 15 minutes
- **WHEN** l'admin lance `proposals:delete 112 --yes` pour une proposition publiée hier
- **THEN** elle disparaît pour tout le salon, sa ligne aussi
