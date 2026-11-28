## ADDED Requirements

### Requirement: Durée d'absence lisible
Quand un joueur est absent, l'icône d'absence de la liste des joueurs SHALL porter, **au survol seulement** (ou au
clavier quand l'icône a le focus ; rien de plus à côté du nom), l'infobulle de la bibliothèque (pas celle du
navigateur) « Absence : <durée> », suivie pour l'hôte de « · /hote donne le rôle d'hôte sans vote » à partir de 5 min,
dans le panneau à 360 px de large comme à la largeur habituelle ; le lecteur d'écran MUST recevoir le même texte (le nom
de l'icône). La durée est arrondie vers le bas et écrite dans une seule unité, sans jamais valoir 0 :

| Durée écoulée | Écriture | Exemples |
|---|---|---|
| moins d'une heure | minutes, au moins « 1 min » | « 1 min », « 40 min », « 59 min » |
| moins d'un jour | heures | « 1 h », « 5 h » (5 h 20 s'écrit « 5 h »), « 23 h » |
| moins d'une semaine | jours | « 1 j », « 3 j », « 6 j » |
| moins de 30 jours | semaines | « 1 sem. », « 2 sem. », « 4 sem. » |
| moins d'un an (365 jours) | mois de 30 jours, 11 au plus | « 1 mois », « 5 mois » |
| un an ou plus | années | « 1 an », « 2 ans » |

Le texte « Absence : 4320 min » MUST ne jamais apparaître. L'infobulle est rafraîchie toutes les 30 s ; le message
serveur de `/hote` n'est pas concerné.

#### Scenario: Absent depuis 40 minutes
- **WHEN** un joueur est absent depuis 40 minutes et je survole son icône
- **THEN** l'infobulle dit « Absence : 40 min »

#### Scenario: Absent depuis trois jours
- **WHEN** un joueur est absent depuis 3 jours
- **THEN** l'infobulle dit « Absence : 3 j »

#### Scenario: Absent depuis cinq heures vingt
- **WHEN** un joueur est absent depuis 5 h 20
- **THEN** l'infobulle dit « Absence : 5 h »

#### Scenario: L'icône au clavier
- **WHEN** j'atteins l'icône d'absence d'un joueur avec Tab
- **THEN** la même infobulle s'affiche, et le lecteur d'écran lit « Absence : <durée> »

### Requirement: Pseudo long et marques de présence
Un pseudo SHALL faire 20 caractères au plus (serveur). Partout où un nom est suivi de ses marques (absence, « (toi) »,
« (spectateur) », couronne, robot), seul le nom MUST être coupé par « … » quand la place manque : les marques restent
entières et visibles, et l'infobulle de l'icône d'absence reste atteignable, à 360 px de large du panneau comme à la
largeur habituelle.

#### Scenario: Pseudo de 20 lettres larges, absent
- **WHEN** un joueur nommé « WWWWWWWWWWWWWWWWWWWW » est absent et le panneau fait 360 px de large
- **THEN** son nom est coupé par « … », l'icône d'absence est visible après lui et son infobulle s'affiche au survol
