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

**Le contexte** : `when(ctx)`, `suggest(arg, ctx)` et `read(arg, ctx)` MUST recevoir le **même** contexte
(`CommandContext`, construit par `contextOf` depuis l'état du salon reçu, jamais une information cachée : les joueurs,
moi, l'hôte, l'activité jouée avec son format, l'heure du serveur, un vote en cours, la table de cartes, le mode du
Demi-disque). Toute commande qui ne sert pas partout MUST déclarer `when` avec la règle du serveur qu'elle reprend
(sa ligne dans « Commandes du chat ») : la liste « / », les suggestions de sa suite et la note « Commande inconnue »
la taisent alors, et l'exécution répond par sa raison sans rien envoyer. **Un effet selon l'activité** : une commande
lit le contexte dans `read` (et `suggest`) et rend l'effet propre à l'activité, au rôle ou à l'état du jeu, `when`
disant où elle ne sert pas ; un besoin nouveau du contexte s'ajoute à `CommandContext` et `contextOf`, avec ses cas
dans les tests du registre.

#### Scenario: Ajouter une commande
- **WHEN** une commande `/des` est ajoutée (son fichier, son entrée dans la liste)
- **THEN** « / » la montre avec son aide, sa suite est proposée et lue, et la note d'une commande inconnue la cite,
  sans autre fichier du chat modifié

#### Scenario: Une commande réservée à un contexte
- **WHEN** une commande déclare `when` (par exemple : seulement pendant une donne de cartes) et que le salon est à la
  Roulette
- **THEN** ni la liste « / », ni sa suite, ni la note d'une commande inconnue ne la proposent ; écrite en entier, elle
  répond par sa raison et n'envoie rien

#### Scenario: Un nom en double
- **WHEN** deux commandes déclarent le même nom
- **THEN** les tests du registre échouent
