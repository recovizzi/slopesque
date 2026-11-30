## ADDED Requirements

### Requirement: Commandes du chat déclarées une fois
Chaque commande du chat SHALL être déclarée **une seule fois**, dans le registre du panneau
(`apps/web/src/features/chat/commands/`) : un fichier par commande ou par famille, la liste dans `index.ts` (l'ordre de
la liste « / »). Une déclaration (`Command`, `registry.ts`) MUST porter : son `id` (stable, en anglais), son `code`
(le nom montré et écrit), ses `names` (tous les noms qu'on peut taper, sans accents ni majuscules, `-` et `_` lus comme
des espaces), son `hint` (sa ligne de la liste « / », en français), et facultativement `when` (la raison pour laquelle
elle ne sert pas ici, dite tout de suite) et `suggest` (ce qui peut suivre) ; et sa lecture `read(arg, ctx)`, la seule
de sa suite, qui rend `{ complete, outcome }` : si Entrée l'envoie, et ce qu'elle fait — une note à moi seul, une
fenêtre, une intention du protocole (typée, avec ce que sa réponse dit) ou un effet local. La liste « / », les
suggestions de la suite, la complétion, la note « Commande inconnue » et l'exécution MUST en dériver, sans autre liste
de noms. **Ajouter une commande** : son fichier (sa déclaration et sa lecture), son entrée dans `index.ts`, ses cas
dans les tests du registre, sa ligne dans la spec « Commandes du chat » ; une fenêtre nouvelle s'ajoute à
`CommandWindow` et à `ChatModals`, un effet nouveau à `CommandOutcome` et à son exécutant (`useSend`). Les droits
restent ceux du serveur : une commande envoie une intention, que le serveur accepte ou refuse avec sa raison. Le texte
d'une commande n'est lu que par le panneau : rien dans `packages/shared` tant que le serveur ne lit pas de commande.

#### Scenario: Ajouter une commande
- **WHEN** une commande `/des` est ajoutée (son fichier, son entrée dans la liste)
- **THEN** « / » la montre avec son aide, sa suite est proposée et lue, et la note d'une commande inconnue la cite,
  sans autre fichier du chat modifié

#### Scenario: Un nom en double
- **WHEN** deux commandes déclarent le même nom
- **THEN** les tests du registre échouent
