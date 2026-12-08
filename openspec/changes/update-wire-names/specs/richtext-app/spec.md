## ADDED Requirements

### Requirement: Données d'un document envoyé
La donnée d'un message de type `doc` telle que le serveur l'envoie (`DocMessageData`) SHALL toujours porter
`mentions` et `participants` :

- `mentions` MUST être la liste des mentions du document (où chacune se trouve dans son texte), **vide** quand le
  document ne mentionne personne : mentionner un joueur n'est jamais obligatoire ;
- `participants` MUST être la liste des joueurs que le document concerne : **son auteur d'abord**, puis, quand le
  document contient un « @activity », les participants de l'activité figés à l'envoi (au plus 50, l'auteur jamais
  deux fois). Elle n'est jamais vide tant que le compte de l'auteur existe ; celui d'un auteur supprimé depuis n'y
  figure plus (la liste peut alors être vide).

Le serveur MUST construire ces deux champs dans la vue du message : la donnée gardée en base ne change pas (les
participants figés seuls), et la vérification des mentions reçoit toujours les participants sans l'auteur. Un message
ne mentionne jamais son auteur, même nommé dans `participants`.

#### Scenario: Un document sans mention
- **WHEN** Léa envoie un document qui ne mentionne personne
- **THEN** sa donnée porte `mentions: []` et `participants: [Léa]`

#### Scenario: Un document avec « @activity »
- **WHEN** Léa, à une table de Tarot avec Hugo et Zoé, envoie un document qui mentionne « @activity »
- **THEN** sa donnée porte la mention et `participants: [Léa, Hugo, Zoé]` ; le document est marqué comme une mention
  chez Hugo et Zoé, pas chez Léa

#### Scenario: Un document gardé avant ce changement
- **WHEN** le salon charge un document gardé sans `mentions` ni `participants`
- **THEN** sa vue porte `mentions: []` et `participants` avec son auteur

#### Scenario: L'auteur a supprimé son compte
- **WHEN** le salon charge un document sans « @activity » dont l'auteur a supprimé son compte
- **THEN** sa vue porte `from: null` et `participants: []`
