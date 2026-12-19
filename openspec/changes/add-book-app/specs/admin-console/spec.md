## ADDED Requirements

### Requirement: Livres publiés en console
La console d'admin SHALL offrir, pour les livres publiés de Ma Petite Histoire : `books:list [--account <uuid>]
[--expiring]` (nom, titre, pseudo du compte, poids, les **pages** — intérieures, comme l'atelier — et les **images de
page** — couvertures et gardes comprises —, chacune nommée, date de publication, date de fin ; `--expiring` : ceux qui finissent
dans les 7 jours), `books:show <nom|id>` (le détail, l'adresse, les deux comptes de pages, les fichiers et leur poids), `books:delete <nom|id>
[--yes]` (le retrait immédiat d'un livre, ligne et fichiers, ses cartes du chat hors ligne, confirmé sauf `--yes` : la modération, faite sur demande)
et `books:stats` (nombre de livres en ligne, place prise, fins des 7 prochains jours). Un livre MUST se désigner par son
nom (celui de l'adresse qu'on signale à l'admin) ou par son identifiant interne. Chaque commande qui change quelque
chose MUST écrire sa ligne au journal d'admin. Il n'y a pas de commande de signalements.
Spec : T-189, T-189b, R-14.

#### Scenario: Retirer un livre sur demande
- **WHEN** l'admin reçoit le lien `<domaine des livres>/la-foret-bleue/`, lance `books:delete la-foret-bleue` et confirme
- **THEN** l'adresse répond « Ce livre n'est plus en ligne. », les fichiers sont supprimés et le journal d'admin note le retrait

#### Scenario: Erreur de frappe
- **WHEN** l'admin lance `books:delete la-foret-bleu`, un nom qu'aucun livre en ligne ne porte
- **THEN** la commande dit « Aucun livre en ligne sous ce nom » et ne supprime rien

#### Scenario: Ce qui finit bientôt
- **WHEN** l'admin lance `books:list --expiring`
- **THEN** il voit les livres qui finissent dans les 7 jours, avec leur date de fin
