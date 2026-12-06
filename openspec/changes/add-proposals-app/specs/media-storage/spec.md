## ADDED Requirements

### Requirement: Images des propositions
Le serveur SHALL accepter un usage d'image `proposal` : le format d'une image du chat (sa version affichée et sa grande
version), dans le seau durable. Une image envoyée pendant l'écriture MUST vivre 7 jours ; référencée par une
proposition publiée (ses images et les stickers qu'elle montre), elle MUST être gardée tant qu'une proposition la
référence ; libérée (proposition supprimée, image retirée par une modification, salon supprimé), elle MUST partir au
balayage suivant. Une proposition MUST n'accepter que des images de l'usage `proposal`.

#### Scenario: Gardée avec sa proposition
- **WHEN** une proposition publiée il y a deux mois montre une image
- **THEN** l'image est toujours servie

#### Scenario: Libérée
- **WHEN** la proposition est supprimée
- **THEN** ses images (et les stickers que rien d'autre ne garde) partent au balayage suivant
