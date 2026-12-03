## Context

Aujourd'hui un message du chat est un texte brut de 500 caractères au plus (`chat:send`), rendu par `RichText`
(segments de `lib/rich-text.ts` : liens, mentions, emoji ; jamais de HTML texte, règle 9). Les sortes de message :
`text | system | media | vote | credit | poll | removed`. Le Sondage (`add-poll-app`) est le modèle d'une application
qui poste une carte dans le chat ; la modification (`add-message-edit`) donne 5 minutes (`EDIT_WINDOW`) ; les mentions
(`add-mentions`) vivent dans `data.mentions` (positions dans `text`), lues par `mentionsMe` (marque du chat, pastilles
des non-lus, compte du serveur pour l'icône) ; `RichInput` (APPS-006) montre les emoji du salon en image dans le champ.

## Goals / Non-Goals

- Buts : un éditeur riche dans une application ; un document structuré, validé par le serveur, rendu par React ; une
  carte repliée et un lecteur ; modification 15 min ; les tableaux (seconde phase, même changement).
- Hors buts : la mise en forme dans le champ du chat, l'écriture à plusieurs, le SVG ; dans les tableaux : la largeur
  des colonnes à la main, trier, formules, couleurs de cellule.

## Decisions

### 1. L'éditeur : Tiptap 3 (ProseMirror), extensions MIT

`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit` (paragraphe, titres, gras, italique, souligné, barré, code, lien,
listes, citation, bloc de code, séparateur, saut de ligne, historique, curseurs de dépôt), `@tiptap/extension-list`
(cases à cocher), `@tiptap/extensions` (texte indicatif), `@tiptap/suggestion` (`@` et `:`) — tous sous licence MIT,
version 3.35.1 épinglée, aucune extension « Pro ». Les tableaux prennent `@tiptap/extension-table` (MIT, sur
`prosemirror-tables`). Tiptap ne vit que dans le morceau de l'application (chargé à sa première ouverture) :
la carte et le lecteur du chat ne l'importent pas. Le DOM éditable est construit par ProseMirror : une exception
nommée `DOM_BUILD` le dit (`features/richtext/editor/`), ses vues de nœuds (média, emoji, mention) étant des
composants React (`ReactNodeViewRenderer`). Rejeté : un `contenteditable` maison comme `RichInput` (des mois de
travail pour l'historique, le collage, les listes), Lexical (aucun gain, et l'utilisateur veut Tiptap pour les
tableaux).

### 2. Le document : JSON structuré, version 1

Un document (`RichDoc`, `packages/shared/src/rich-doc.ts`) : `{ v: 1, title, content }`. `content` reprend la forme de
ProseMirror (ce que Tiptap produit), réduite aux nœuds et attributs permis, chaque champ toujours écrit (`content: []`
d'un bloc vide, `marks: []` d'un texte simple) :

- blocs : `paragraph`, `heading` (`level` 1 ou 2), `blockquote`, `bulletList`, `orderedList` (`start`), `taskList`,
  `codeBlock` (du texte sans marque), `horizontalRule`, `media` (à la racine seulement) ;
- éléments de liste : `listItem`, `taskItem` (`checked`) ; dans la ligne : `text` (`marks`), `hardBreak`, `mention`
  (`id` : un membre ou `everyone` / `activity`, `label`) ;
- marques : `bold`, `italic`, `underline`, `strike`, `code`, `link` (`href`).

Les tableaux s'ajouteront comme un nouveau bloc (`table`, `tableRow`, `tableCell`…) : un document v1 reste valide tel
quel, `v` ne change que si un nœud existant change de sens. Le client convertit (`features/richtext/convert.ts`, pur,
testé) le JSON de Tiptap vers ce format (attributs en trop retirés) et retour (les emoji du salon en nœuds, les adresses
des images). Rejeté : Markdown (les médias et leurs attributs, les cases, l'ambiguïté du collage), HTML (règle 9),
`generateHTML` (idem).

### 3. Le message `doc`

Une nouvelle sorte de message, `doc`, écrite par `ChatService` comme les autres. En base : `text` = le texte entier du
document (le titre puis chaque bloc sur sa ligne, `@Nom` et `:nom:` compris : la recherche de l'admin, la réécriture
d'un emoji), `data` = `{ doc, mentions, participants? }`. Les **mentions** sont celles des nœuds `mention`, à leur place
dans ce texte : `mentionsMe` (marque, non-lus, compte de l'icône) les lit sans changer. La **vue** (`MessageView`) porte
`text` = le **titre affiché** (le titre, sinon la première ligne du texte, 120 caractères au plus) et
`data = { doc, pictures, mentions… }` ; la **citation** d'une réponse prend ce titre sans mention. Un document compte
dans les non-lus comme un message (`COUNTED_KINDS`). Rejeté : un document hors des messages (une table à part) — il
perdrait réactions, réponses, non-lus, purge de 30 jours.

### 4. Validation par le serveur

`doc:post { doc }` → `{ id }`, `doc:edit-open { id }` → `{ until }`, `doc:edit { id, doc }` → `null` (module
`activities/richtext/`, débit des messages). Le schéma zod refuse tout nœud, marque ou attribut inconnu ; puis
`checkDoc` (pur, partagé) : 10 000 caractères au plus, 20 médias, 30 mentions, 6 niveaux d'imbrication, 5 000 nœuds,
liens `http:` / `https:` seulement (2 048 caractères), un bloc de code sans marque, un document non vide (un texte ou un
média). Le serveur vérifie ensuite chaque média (une image : une image du chat existante ; un sticker : un sticker du
salon ; un GIF : un lien de fournisseur, comme `chat:gif`) et chaque mention (un membre du salon, son nom actuel écrit
dans `label` ; un inconnu refuse le document ; `@activity` fige les participants comme un message). Messages d'erreur en
français, dits à l'auteur seul.

### 5. Médias

Un nœud `media` : `{ kind: image | gif | sticker, ref, gif, size: s | m | l, align: left | center | right, caption }`.
`ref` : l'identifiant d'une image du chat (téléversée avec un ticket `chat`, réduite par l'appareil comme dans le chat),
ou d'un sticker du salon ; `gif` : le lien du fournisseur (`GifRef`), sinon nul. La vue ajoute
`data.pictures[ref] = { src, full, w, h, animated } | null` (nul : image expirée ou supprimée, sticker supprimé →
« Image plus disponible », « Sticker plus disponible »). Les images vivent comme celles du chat (une semaine, renouvelée
par l'envoi et l'enregistrement). Tailles : ⅓, ⅔, pleine largeur de la feuille (jamais plus grande que l'image) ; un
sticker 96 ou 160 px. Pas d'habillage : un média est un bloc. Rejeté : des médias dans la ligne (sauf les emoji) —
illisible à 360 px.

### 6. Emoji du salon : du texte `:nom:`

Dans le document comme dans un message : le texte `:nom:` (l'éditeur le montre en image, nœud `emoji` converti à
l'enregistrement). Un renommage réécrit les documents du salon (chaque texte, avec `renameEmojiIn`), une suppression
laisse le texte. Le lecteur les rend par `RichText` (avec liens et emoji ; les mentions sont des nœuds).

### 7. Modifier : 15 minutes, puis 15 minutes après l'ouverture

`DOC_EDIT_WINDOW = 15 min`. `editCheck` accepte un `doc` 15 minutes après l'envoi (le crayon, « Modifier » sur la
carte). `doc:edit-open` vérifie l'auteur et ce délai, puis note l'ouverture (`messages.edit_opened_at`, migration
`0012`) et répond l'heure limite (`until` = ouverture + 15 min) ; ouvert de nouveau dans les 15 minutes de l'envoi,
l'heure repart ; après, une ouverture encore valable est rendue telle quelle. `doc:edit` est accepté par l'auteur tant
que l'envoi a moins de 15 minutes **ou** que l'ouverture en a moins de 15 (`docSaveCheck`, pur). L'enregistrement
remplace le document, ses mentions (les participants figés gardés) et `edited_at` ; tous reçoivent `message-edited`
(la carte, le lecteur ouvert, les citations). `chat:edit` refuse un document. La reprise du chat (`since`) rafraîchit
les messages des 30 dernières minutes. Rejeté : un verrou côté client seulement (le serveur fait foi).

### 8. Rendu : React, jamais de HTML

`features/richtext/view/` rend le document par des composants (`DocBlocks`, `DocInline`) : titres, listes, cases
(désactivées), citation, code, séparateur, figures. Le texte d'un passage passe par `RichText` (emoji, adresses), sauf
dans le code ; un lien marqué est un `<a>` qui appelle `onLink` (le menu du chat). La carte (`DocCard`) montre les
premiers blocs (sans médias) sous un masque en dégradé et la vignette ; le lecteur (`DocReader`, sur `Reader` de la
bibliothèque) le document entier, le même composant pour l'Aperçu (`mode="preview"`).

### 9. L'application

`features/richtext/` : `RichTextApp` (mémoire `device` : `draft`, `aside` pendant une modification, `editing`),
`Editor` (Tiptap), `Tools` (la barre B : `Toolbar` verticale, `IconButton` à bascule, `Menu` à droite, « ⋯ » sous
420 px de haut, mesuré par une requête de conteneur), `MediaView` (la vue du nœud média et sa barre), `Footer`
(compteur, `Meter`, actions), `EditBanner`. Le chat : `Message` montre `DocCard` pour un `doc` ; le crayon ou
« Modifier » ouvre l'application en modification (`openDocEdit`, `features/richtext/actions.ts`). Insérer : image
(fichier, collage, dépôt), GIF (`GifPicker`), sticker (le panneau des stickers), emoji (`EmojiPicker`), mention.

### 10. Bibliothèque

- `icons-editor.tsx` (bold, italic, underline, strike, code, codeBlock, heading, listBullet, listOrdered, checklist,
  quote, separator, image, more, redo, trash, at, caption, alignLeft, alignCenter, alignRight), réunies dans `ICONS`.
- `IconButton` `pressed` : `aria-pressed`, teinte d'accent.
- `Menu` `side="right"` (s'ouvre à droite de son bouton, en haut aligné) ; `MenuItem` `keys` (le raccourci en `<kbd>`
  à droite).
- `Reader` : une grande fenêtre de lecture sur `Lightbox` (tête, corps qui défile, pied), 760 px au plus.

## Risks / Trade-offs

- Poids : Tiptap et ProseMirror (~150 Ko min.) dans le morceau de l'application seulement.
- Un document de 10 000 caractères fait ~60 Ko de JSON par message : la page du chat (50 messages) reste raisonnable ;
  la carte n'en montre que le début.
- Les images d'un brouillon gardé plus d'une semaine expirent : refus clair à l'envoi.

## Migration Plan

Migration `0012` : `messages.edit_opened_at timestamptz` (nulle). Aucune donnée à reprendre.

### 11. Les tableaux (seconde phase)

Format : un bloc racine `table` → `tableRow` (1 à 40) → `tableHeader` | `tableCell` (`attrs` : `colspan` 1–8,
`rowspan` 1–40, `align` `left` | `center` | `right` | `null`) → `paragraph`+ **ou** un seul `media`. Le serveur
reconstruit la grille comme `prosemirror-tables` (`TableMap`) : chaque cellule posée à la première place libre de sa
ligne, sur `rowspan` × `colspan` ; il refuse un chevauchement, une cellule qui dépasse la dernière ligne, des lignes de
largeurs différentes, plus de 8 colonnes, plus de 40 lignes, plus de 5 tableaux (« Ce tableau est mal formé. », « 8
colonnes et 40 lignes au plus dans un tableau. », « 5 tableaux au plus dans un document. »). Le texte des cellules
compte dans les 10 000 caractères, leurs médias dans les 20 ; chaque paragraphe d'une cellule est une ligne du texte du
message (ses mentions).

Éditeur : `TableKit` (MIT), `resizable: false` ; le contenu des cellules restreint (`(paragraph+ | media)`) ; le tableau
est une vue React (`ReactNodeViewRenderer`, son `tbody` comme contenu) : son cadre est la `ScrollArea` horizontale de
la bibliothèque, la barre du tableau (une bulle au-dessus, calée à droite ; à moins de 420 px de large « Ligne ▾ »,
« Colonne ▾ ») et les bandes « + » (une colonne à droite, une ligne dessous : bordure pointillée, coins arrondis)
n'existent que pendant que le curseur est dedans. Viser « Supprimer la ligne / la colonne » teinte ce qui partira ;
supprimer le tableau demande confirmation. « ⋯ » : En-têtes (première ligne, première colonne), Alignement de la colonne
(gauche, centre, droite, sur toute la colonne), Cellules (fusionner une sélection de cellules, scinder). Un média va dans
une cellule vide (sinon un message). Un tableau collé passe par `transformPasted` : coupé à 8 colonnes et 40 lignes
(puis réparé par `fixTables`), les tableaux au-delà de 5 retirés, avec un message. Rendu (aperçu, lecteur, carte) :
React, `table.rt-table` dans la même `ScrollArea` ; colonnes automatiques, entre 56 et 280 px, le texte revient à la
ligne. La carte s'allonge un peu quand ses premières lignes tiennent un tableau ; son résumé compte les tableaux.
Rejeté : la largeur des colonnes à la main (au doigt, des pixels qui ne tombent pas juste entre 360 et 760), le
`tableWrapper` de Tiptap (sa barre de défilement native, pas la nôtre).

### 12. L'alignement (retour de test)

Le texte : un attribut `align` (`left`, `center`, `right` ou `null`, qui vaut à gauche) sur les paragraphes et les
titres, écrit par le client à chaque bloc ; le schéma met `null` quand il manque (documents gardés avant), et le
serveur relit un document gardé par ce schéma avant de le montrer. Une petite extension à nous (pas
`@tiptap/extension-text-align`) : l'attribut, ses commandes et Ctrl+Maj+L / E / R, qui alignent les cellules quand le
curseur est dans un tableau. Une ligne de cellule n'a pas d'alignement à elle : c'est la cellule qui aligne (un seul
réglage à comprendre, et le collage d'une page ne l'importe pas).

Les cellules : `align` (`left`, `center`, `right` ou `null`) et `valign` (`top`, `middle`, `bottom` ou `null`) sur
chaque cellule, posés par `setCellAttribute` de prosemirror-tables, qui vise la cellule du curseur ou toutes celles de
la sélection — une cellule fusionnée est une cellule. La première version alignait la colonne entière (sélection de
colonne) et l'attribut n'existait pas dans le schéma de l'éditeur : rien ne s'alignait. Rendu : les classes
`align-*` et `valign-*` sur `td` / `th`, `vertical-align` de la cellule (qui couvre toute sa hauteur fusionnée).
