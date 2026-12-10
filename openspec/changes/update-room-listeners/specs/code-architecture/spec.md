## ADDED Requirements

### Requirement: Un écouteur qui plante n'en prive pas les autres
Quand un service du serveur prévient d'autres services d'un évènement (`Listeners`), chaque écouteur MUST être appelé
l'un après l'autre dans l'ordre où il a été ajouté, et l'erreur de l'un MUST être attrapée et journalisée (le nom du
groupe d'écouteurs, la place de l'écouteur et l'erreur) sans empêcher les suivants de recevoir l'évènement. L'appelant
ne reçoit pas l'erreur d'un écouteur.

#### Scenario: Un écouteur lève une erreur
- **GIVEN** trois écouteurs ajoutés, dont celui du milieu lève une erreur
- **WHEN** l'évènement est émis
- **THEN** le premier et le troisième le reçoivent, l'erreur est journalisée avec le nom du groupe, et l'appelant
  n'est pas interrompu
