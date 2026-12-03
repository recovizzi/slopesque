## Context

Aujourd'hui (`apps/server/src/chat/library.service.ts`) : `stickers` (`id`, `room_id`, `media_id`, `added_by`,
`used_at`), 60 par salon, le moins récemment utilisé retiré en silence, `sticker:remove` sans contrôle d'auteur (la ligne
supprimée, l'image balayée : les anciens messages perdent leur image, « Sticker plus disponible ») ; `custom_emoji`
(clé `room_id` + `name`, `media_id`, `added_by`, `created_at`), sans limite, ni renommage ni retrait, l'ajout annoncé
dans le chat. Un message garde le texte `:nom:`, résolu à l'affichage avec la liste actuelle (`lib/rich-text.ts`). Les
images : sticker 320 px ≤ 90 Ko, emoji 128 px ≤ 24 Ko, animation gardée (`media/formats.ts`).

## Decisions

### 1. Une application `features/stickers/`, l'identifiant `stickers`

Déjà au registre en « Bientôt » (`smile`, teinte 44, mémoire `room`) : elle passe `ready`, `layout: 'fill'` (un en-tête
fixe, la grille défile dessous dans sa propre `ScrollArea`), « Rien n'est perdu : les stickers et les emoji restent au
salon. » à la fermeture. Sa mémoire (par salon) garde l'onglet, le tri de chaque onglet et la fiche ouverte ; la liste
de revue vit dans le composant (perdue à la fermeture, ou hors ligne). Rejeté : garder la revue en mémoire (des
fichiers ne se rangent pas dans `localStorage`).

### 2. Données et migration

`stickers` : `created_at` (rempli par `used_at` pour les lignes existantes), `updated_by` (compte, `set null`),
`updated_at` (nul). `custom_emoji` : `id uuid not null default gen_random_uuid() unique`, `updated_by`, `updated_at`. La
clé `(room_id, name)` reste : elle garantit l'unicité d'un nom dans le salon, et un renommage est un `update` de `name`.
Un sticker n'est jamais modifié aujourd'hui (pas de nom) : ses `updated_*` restent nuls, prêts pour une modification
future. Rejeté : une nouvelle clé primaire `id` pour les emoji (même effet, migration plus lourde).

Vues (`packages/shared`) : `StickerView { id, src, w, h, bytes, animated, by, at, updatedBy, updatedAt }` et
`EmojiView { id, name, url, w, h, bytes, animated, by, at, updatedBy, updatedAt }`, toutes les valeurs toujours
envoyées (`null` quand vide). Les stickers restent envoyés par dernier usage (l'ordre du panneau du chat) ; l'application
trie elle-même.

### 3. Limites : refus, jamais de retrait silencieux

`LIBRARY_LIMITS = { stickers: 60, emoji: 100 }` (partagé). Le serveur insère puis compte : au-delà, la ligne qu'il vient
d'écrire est retirée et l'ajout refusé (« La bibliothèque est pleine : 60 stickers sur 60. Supprime un sticker pour en
ajouter un autre. »), ce qui tient aussi quand deux joueurs ajoutent en même temps. Un sticker dont l'image est déjà
dans la bibliothèque n'est pas ajouté deux fois (il passe en dernier usage). L'interface bloque avant : compte en rouge,
« Ajouter » grisé, et une liste de revue qui dépasse les places libres ne s'envoie pas. Rejeté : ajouter ce qui tient
(un ajout partiel surprend).

### 4. Renommer un emoji : ses usages réécrits par le serveur

`emoji:rename { id, name }` : nom vérifié (`[a-z0-9_]{2,24}`, libre dans le salon), `updated_by` / `updated_at` posés.
Puis :

- **Messages** : ceux du salon dont le texte contient `:ancien:` (sauf les sondages, dont la question vit dans leurs
  données) sont réécrits par une fonction pure partagée, `renameEmojiIn(text, from, to, kept)` : elle lit les `:nom:`
  avec la même expression que l'affichage (`/:([a-z0-9_]{2,24}):/g`, dans l'ordre), remplace ceux qui valent `from` hors
  des plages protégées (les mentions, les noms littéraux), et décale ces plages (`data.mentions[].at`,
  `data.literal[].at`). `edited_at` ne change pas (ce n'est pas une modification de l'auteur) ; `rewritten_at` est posé
  (décision 7). Chacun reçoit `message-edited` (le message et sa citation : les réponses qui le citent suivent).
- **Réactions** : `:ancien:` devient `:nouveau:` sur les messages du salon (une réaction déjà présente sous le nouveau nom,
  restée d'un emoji supprimé, absorbe l'ancienne) ; `reactions` pour chaque message touché.
- **Annonce** : « Léa a renommé :ouf: en :pfiou: », noms littéraux (décision 6).

Rejeté : un identifiant d'emoji dans le texte des messages (le texte copié ne serait plus lisible, et le choix
« se rebrancher sur un emoji recréé » de l'utilisateur ne tiendrait plus) ; réécrire à l'affichage (il faudrait garder
l'historique des noms).

### 5. Supprimer : l'emoji redevient du texte, le sticker disparaît

`emoji:remove { id }` : la ligne supprimée, l'image balayée aussitôt ; les messages et les réactions ne changent pas :
`:ouf:` s'affiche en texte, et se rebranche sur un emoji recréé plus tard sous ce nom (voulu). Annonce « Léa a supprimé
l'emoji :ouf: » (nom littéral). `sticker:remove { id }` : la ligne supprimée, puis les messages **du salon** qui le
montraient sont détachés (`media_id` nul, `rewritten_at` posé, `message-updated` : « Sticker plus disponible »), et
l'image balayée si plus rien ne la garde (un autre salon peut avoir la même). Aucune annonce. Rejeté : compter sur le
seul balayage (l'image partagée par un autre salon resterait dans les anciens messages de celui-ci).

### 6. Noms littéraux dans les annonces

Un message système porte `data.literal: { at, len }[]`, des plages de son texte à montrer telles quelles :
`RichText` (option `literal`) les rend en texte, sans image ni code d'emoji, et la réécriture d'un renommage les saute.
Les autres emoji d'un message système restent des images (l'annonce de l'ajout d'un emoji, qui suit le renommage).
Rejeté : des caractères invisibles dans le nom (copiés avec le texte) ; plus d'emoji dans les messages système (refusé
par l'utilisateur).

### 7. Le chat gardé sur l'appareil suit les réécritures

Un appareil reprend son chat avec son dernier message (`since`) : seuls ses 30 derniers sont rafraîchis. Les messages
réécrits depuis (`rewritten_at` postérieur à la date de ce dernier message) sont ajoutés à la page, 300 au plus (ce que
l'appareil garde), et `mergeChat` remplace par identifiant ceux qu'il avait. Les réponses qui citent un message réécrit
sont marquées aussi (leur citation change). Rejeté : recharger tout le chat (une page qui recouvre la mémoire de
l'appareil garde les plus anciens, restés faux).

### 8. Tri

Une fonction pure `sortLibrary(items, order)` ; `order` : `new` (plus récents d'abord, par défaut), `old`, `az`, `za`
(emoji), `gif` (GIF d'abord), `still` (images fixes d'abord) ; dans un groupe de format, le plus récent d'abord ; « date »
est la date d'ajout. Le bouton (icône `sort` et le nom court de l'ordre actuel) ouvre un menu de la bibliothèque
(`MenuItem` coché : `menuitemradio`). Sur l'onglet Emoji il suit la recherche ; sur l'onglet Stickers, sans recherche, il
est au bout de la ligne d'aide. Rejeté : deux réglages (clé puis sens) : deux clics pour un seul choix.

### 9. Boutons d'une fenêtre empilés à l'étroit

`ModalButtons` mesure (`ResizeObserver`) si ses boutons, à leur largeur naturelle et avec leurs espaces, tiennent sur sa
largeur ; sinon il prend `.is-stacked` : une colonne, chaque bouton sur toute la largeur, l'action en haut et « Annuler »
dessous (`column-reverse` : l'ordre du clavier reste celui du code). Toutes les fenêtres en profitent sans réglage.
Rejeté : `flex-wrap` seul (deux boutons sur trois sur la première ligne, et pas sur toute la largeur) ; une requête de
conteneur à largeur fixe (le seuil dépend des libellés).

### 10. Insérer dans le chat, « Gérer »

`features/chat/insert.ts` : `insertInChat(text)` garde la demande ; le champ du chat (monté) l'écrit au curseur ; la coque
(`App.tsx`) ouvre le tiroir de gauche sur l'onglet Chat quand une application est affichée. « Gérer » (panneau des
stickers, fenêtre d'emoji) écrit l'onglet voulu et ferme la fiche dans la mémoire de l'application, puis la lance.

### 11. Grands emoji

`bigEmoji(text, custom)` (`lib/emoji.ts`) : le texte, espaces mis à part, n'est fait que d'emoji (un graphème
pictographique, ou un `:nom:` du salon), au plus `BIG_EMOJI_MAX` (**3**, décidé après l'essai). Le message (`text`, sans
image) prend `.msg-big` : une taille de police qui donne un emoji standard d'environ 48 px de haut, et une image
d'emoji personnalisé de la même hauteur (sa taille posée en `em` dans `.msg-big`, au lieu des 1,5 em du texte, plus
grande qu'un glyphe). 48 px : trois fois l'emoji du texte (≈ 16 px de glyphe), un peu plus du tiers d'un sticker
(128 px) ; trois grands emoji tiennent à 360 px. Rejeté : agrandir seulement la police (l'image personnalisée, en
1,5 em, dépassait le glyphe standard d'un quart).

### 12. La bibliothèque

`ImageGrid` : `caption` (un nom sous l'image), un badge « GIF » pour une image `animated`, `--grid-min` (la taille
minimale d'une tuile) ; `MenuItem` `checked` ; icônes `sort`, `check`. Chacun dans `?kit`, un test, et utilisé.

### 13. Le champ du chat : `RichInput`, un contenteditable tenu par le composant

Un `<input>` ne montre que du texte. `RichInput` (`design/composites/`) est un `div contenteditable` d'une ligne
(`role="textbox"`, `aria-multiline="false"`) dont **le contenu n'appartient pas à React** : le composant l'écrit
lui-même (`rich-input-dom.ts` : des nœuds texte et des `<img>`, une par morceau que lui désigne `pictures(text)`, son
`data-text` valant le texte qu'elle remplace) et le **relit** à chaque saisie. Sa valeur reste un texte (`:ouf:` dans la
valeur, l'image à l'écran) : le brouillon, l'envoi, les suggestions et l'édition travaillent sur ce texte comme avant.

- **Écrire peu** : le contenu n'est réécrit que si le texte ou ses images diffèrent de ce qui est affiché ; le curseur
  est remis à la même place dans le texte (une image compte pour la longueur de son texte ; un curseur qui tomberait
  dedans passe après) ; rien n'est réécrit pendant une composition (IME), seulement à sa fin.
- **Atomique** : une `<img>` est un seul objet pour le navigateur (flèches, sélection) ; Retour arrière et Suppr contre
  une image (et avec Ctrl ou Alt) l'effacent entière, par le composant (`keydown`, et `beforeinput` pour un clavier
  virtuel), sans dépendre du navigateur.
- **Texte seulement** : collage (`text/plain` seul, sauts de ligne en espaces, tronqué à `maxLength`), dépôt d'un texte
  (au point de dépôt), copie et coupe (le texte de la sélection : `:nom:` pour une image) ; mise en forme refusée
  (`beforeinput` `format…`) ; un élément venu d'ailleurs (un `<br>` du navigateur…) disparaît à la relecture, son texte
  gardé. Aucune voie n'écrit du HTML.
- **Comme un champ** : Entrée soumet le formulaire (`requestSubmit`, ce que fait un `<input>` seul de son formulaire) ;
  le texte indicatif (`data-placeholder`, montré quand le champ est vide) ; `disabled` (`contenteditable` faux,
  `aria-disabled`) ; le style de `TextInput` (le même bloc de `field.css`). Ctrl+Z / Ctrl+Y : un **historique du
  composant** (la frappe regroupée par pause d'une seconde), car le navigateur ne sait pas défaire ce que le script a
  réécrit ; une valeur posée de l'extérieur le remet à zéro.
- **Une API de champ** : la `ref` donne `{ element, value, selectionStart, selectionEnd, focus(), setSelectionRange(),
  setValue(text, at) }` ; `useDraft`, `useSend`, `Chat` s'en servent comme de l'`<input>` (seul `input.value = …`
  devient `setValue`).
- **Le chat** : `pictures` = `customEmojiSpans(text, custom)` (`lib/rich-text.ts`) : les `:nom:` du salon hors des
  liens, comme `parseRich` les montre dans un message ; la liste des emoji change (un emoji supprimé, renommé) → le
  champ se réécrit. Le champ de réponse de la visionneuse prend le même composant (il partage `useDraft`).
- **Exception** : `DOM_BUILD` pour `design/composites/rich-input-dom.ts` (`document.createElement('img')`) : le
  contenu d'un contenteditable est au navigateur pendant la frappe, React ne peut pas le réconcilier ; l'adresse est
  une propriété (`img.src`), le texte des nœuds texte, jamais de HTML.
- **Pourquoi `design/`** : le champ ne sait rien du chat (une fonction lui dit quoi montrer en image), a l'apparence des
  champs de la bibliothèque, et sert à deux endroits ; la règle « pas de contrôle fait à la main hors de `design/` »
  vaut aussi pour lui.
- **e2e** : un `div` n'a pas d'attribut `name` : le champ porte `data-name="text"` ; les étapes lisent sa valeur par
  une aide (`fieldValue`) qui relit le texte et le `data-text` des images, comme le composant.

Rejeté : un `<input>` avec un calque d'images par-dessus (`:ouf:` fait cinq caractères, l'image un seul : le curseur
ne tombe plus en face) ; React rendant les enfants (`suppressContentEditableWarning`) : le navigateur retire ou
découpe les nœuds de React pendant la frappe, et la réconciliation casse (nœud introuvable, curseur perdu, IME
coupée) ; `contenteditable="plaintext-only"` (le collage brut offert par le navigateur, mais les sélecteurs
`[contenteditable="true"]` de l'application ne le voient plus, et le collage est de toute façon tenu par le composant) ;
une bibliothèque d'édition (Lexical, Slate) : lourde pour un champ d'une ligne.

### 14. Garde-fou des migrations

Les migrations s'appliquent déjà seules : `DbModule` (`src/db/db.module.ts`) appelle `runMigrations`
(`src/db/migrate.ts`) avant de servir, sous un verrou consultatif Postgres, et l'image de production copie `drizzle/`
(`apps/server/Dockerfile`). Il manquait un garde-fou contre un `schema.ts` changé sans `pnpm db:generate`.

`apps/server/scripts/check-migrations.mjs` (`pnpm db:check`, lancé par le `lint` du serveur, donc par `pnpm check` et
la CI) copie `drizzle/` dans un dossier temporaire, y fait générer `drizzle-kit generate` (sans configuration :
`--dialect`, `--schema`, `--out`, sans base de données ; l'entrée standard fermée), puis passe seulement si drizzle-kit
dit « No schema changes » **et** que la copie n'a pas changé ; sinon il échoue avec la sortie de drizzle-kit et « lance
pnpm db:generate ». drizzle-kit répond 0 même quand il échoue (une question sans terminal : colonne renommée ?) : le
contrôle lit donc sa sortie et la copie, pas son code de retour. Rejeté : `drizzle-kit check` (la cohérence des
instantanés entre eux, pas le schéma) ; comparer à une base (il faudrait Postgres au lint) ; générer dans le vrai
dossier puis `git diff` (le dépôt touché).

## Risks / Trade-offs

- Un emoji très utilisé : des centaines de messages réécrits d'un coup (30 jours de chat). Une requête par message,
  acceptable pour un salon d'amis ; à mesurer si un salon s'en plaint.
- Les réactions récentes gardées sur un appareil (`device.recent`) gardent l'ancien nom après un renommage : la barre de
  réaction le montre en texte jusqu'au prochain usage. Accepté.
- Le champ riche : un contenteditable diffère d'un navigateur à l'autre (Chrome, Firefox) ; le composant tient
  lui-même les gestes qui comptent (effacer une image, coller, copier, Entrée, Ctrl+Z) et relit le contenu après chaque
  saisie, mais un geste rare (dicter, une correction d'orthographe) passe par le navigateur puis la relecture.
