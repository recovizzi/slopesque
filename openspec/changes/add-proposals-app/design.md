## Context

La proposition détaillée, la maquette et ses captures : `.ai-docs/apps-010/DESIGN.md` et `NOTES.md` (local). Elles
disent « recommandation » ; le nom retenu est **proposition** (décision 9) : partout ailleurs, ce document fait foi.

## Decisions

### 1. Un éditeur, deux hôtes : profil et poignée
L'éditeur du Texte riche sort de `RichTextApp` en un composant `features/richtext/editor/DocEditor.tsx`, configuré par
un `DocEditorProfile` (titre facultatif ou obligatoire, usage des images envoyées, mentions spéciales, mots de l'action
et de l'aperçu) et piloté par une `DocEditorHandle` (`final`, `reason`, `clear`, `flush`, `isBlank`). L'hôte donne où
il garde son brouillon (`DraftStore`), un bandeau et son action ; il fait l'envoi. `RichTextApp` et `open.ts` passent
dans `richtext/app/`. **Pourquoi** : le précédent de Dessin (`EditorProfile`, `DrawEditorHandle`) ; un futur hôte
n'ajoute qu'un profil. **Rejeté** : copier l'éditeur dans `features/proposals` (deux éditeurs à tenir) ; un drapeau
« mode proposition » dans `RichTextApp` (l'application connaîtrait ses hôtes).

L'éditeur continue de lire le salon (membres, emoji, stickers) par un seul fichier, `editor/room.ts`. **Rejeté** :
tout injecter comme Dessin (aucun hôte hors salon aujourd'hui ; un seul point à changer le jour venu). Un lint léger
garde la frontière : `richtext/editor/` n'importe ni `richtext/app/` ni `features/proposals/`.

### 2. Carte et lecteur partagés
`view/DocCardView.tsx` (tête, titre, premières lignes, vignette, emplacement d'actions) sert la carte du chat et celle
d'une proposition. Le lecteur partagé (`reader/`) reçoit des **sources** (`registerReaderSource('chat' | 'proposal',
…)`) ; l'aperçu reste une cible à part ; `DocReaderHost` ne nomme aucune fonctionnalité. **Rejeté** : un second
lecteur posé dans le volet de l'application (le lecteur du chat couvre toute la zone sous l'en-tête ; la décision de
l'utilisateur : « la même intégration que le richtext dans le chat »).

La visionneuse d'images suit le même principe (construit) : des sources (`registerViewerSource('chat' |
'proposal', …)`), `ImageViewer` ne nomme aucune fonctionnalité.

### 3. La règle 4 dans une seule fonction
`packages/engines/src/proposals.ts` : `ratingOf(values, me)` rend le compte, mon avis et la moyenne des autres —
`null` tant que je n'ai pas noté. Toute vue des propositions de l'application y passe (`proposal:list`, `proposal:get`,
la réponse de `proposal:rate`, l'évènement `rated` par joueur). Le tri « Par couronnes » ne classe par moyenne que mes
notées. **Exception volontaire** (décision 11) : `proposal:export` porte la moyenne et le nombre d'avis de chacune.
**Rejeté** : masquer seulement dans l'interface (la règle 4 veut que le serveur n'envoie rien).

### 4. La fenêtre de modification : celle du document
Une proposition est un document : `editCheck` / `docSaveCheck` de `message-edit.ts` avec `kind: 'doc'` ;
`proposal:edit-open` note `edit_opened_at` comme `doc:edit-open`. Supprimer : `editCheck` (15 min après la
publication). **Rejeté** : une constante ou une règle à part (décision 2).

### 5. Données
`proposals` (salon, auteur, titre, `data` = `{ doc, pictures, mentions? }` comme un document du chat, dates,
`edit_opened_at`), `proposal_ratings` (valeur 0–10, une par joueur), `proposal_media` (les images et stickers
référencés). Moyenne et compte calculés à la lecture. Salon supprimé : tout part avec lui ; compte supprimé : ses
propositions restent (« un ancien joueur »), ses avis partent. Purgées 30 jours après leur publication (décision 18 : la rétention du serveur, `upkeep/retention.service.ts`, toutes les heures, avis et lignes du chat avec elles ; images au balayage). **Rejeté** : des colonnes
dénormalisées (somme, compte) — quelques dizaines de propositions par salon.

Construit : `data` ne garde pas `pictures` (lues à chaque vue depuis `proposal_media`, comme les documents du chat) ;
la date s'appelle `created_at` ; la ligne du chat est notée sur la proposition (`message_id`, mis à `null` par la
purge du chat). `author` dans les vues est l'identifiant du compte, comme `MessageView.from`. `proposal:list` rend
`total` (le nombre du salon) ; `after` est un décalage (le nombre de cartes déjà reçues dans cet ordre).

### 6. Images : un usage `proposal`, durable
Le format du chat (800 px et la grande version), dans le seau durable ; 7 jours pour un brouillon, puis gardée tant
qu'une proposition la référence (`proposal_media`, une clause du balayage) ; les stickers utilisés y sont référencés
aussi. **Rejeté** : l'usage `chat` (il expire avec le chat) ; copier les images à la publication.

### 7. La préparation d'un document, partagée
`ChatDocs.prepare` (limites, liens, images, stickers, mentions relabellisées par les membres du salon) devient un
service `DocPrep`, paramétré par l'usage d'image accepté et les mentions spéciales permises ; le chat et les
propositions l'appellent.

### 8. La ligne du chat : un message `proposal` de l'auteur
La ligne « Léa a publié une proposition : « titre » [dans laquelle vous êtes cité @Max @Inès] » est un **message de
l'auteur**, de genre `proposal` : `data = { proposal: { id, title }, mentions }`, les mentions étant les plages des
`@pseudo` du texte. Ajouter `proposal` à `COUNTED_KINDS` le compte comme un message de joueur et `mentionsMe` fait le
reste : pastille, bulle bleue, bulle de l'icône — **aucun chemin propre**. Le chat la dessine comme une ligne du salon
(`msg sys`), cliquable. **Rejeté** : un message système (`from: null`) — il n'est ni compté ni une mention.

### 9. Le direct
Un évènement **non numéroté** `proposal` sur le canal du salon (comme les effets) : `added`, `edited`, `removed`,
`rated` (par joueur). **Rejeté** : des évènements numérotés dans l'état du salon (la liste est paginée, elle n'est pas
dans `RoomState`).

### 10. Les couronnes : une pièce de la bibliothèque
`design/primitives/CrownRating.tsx` : `role="slider"` 0–10, demi-couronnes au clic, glisser (envoi au relâcher),
0 en glissant à gauche, `touch-action: pan-y`, clavier ; la moyenne des autres en or fondu et un trait. **Rejeté** :
une variante d'étoiles générique (la couronne est le langage du jeu ; un `glyph` pourra venir).

## Risks / Trade-offs

- L'extraction peut casser Texte riche → extraite d'abord, sans changement de comportement, tests et e2e `run` verts.
- Une moyenne peut fuir par un chemin oublié → `ratingOf` unique ; tests serveur sur chaque chemin.
- Le compte de la ligne `proposal` dans les non-lus change les pastilles → voulu (décision 14).
