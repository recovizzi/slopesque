## Why

Les stickers et les emoji personnalisés d'un salon existent déjà dans le chat (menu « + » → Sticker, un fichier
choisi devenu « Emoji »), mais on ne peut ni les **voir d'ensemble**, ni **renommer** un emoji, ni en **supprimer**
un, et la bibliothèque de stickers retire en silence le moins récemment utilisé quand elle est pleine. L'utilisateur
veut une application personnelle **Stickers et emoji** (tâche APPS-006) : « voir les stickers et emoji personnalisés
afin de pouvoir les renommer, supprimer ou en ajouter de nouveaux directement avec un fichier ». La maquette
(`stickers-mockup/`, 22 scènes) est validée avec ses retours.

## Décisions de l'utilisateur (2026-12-03)

- **Droits** : tous les joueurs du salon ont tous les droits sur tout le contenu personnalisé. Renommer ou supprimer un
  élément **qu'on n'a pas ajouté** passe par une confirmation qui le dit ; **supprimer** demande toujours une
  confirmation ; renommer **son propre** emoji ne demande rien.
- **Stickers sans nom** (pas de renommage) ; **emoji** renommables et supprimables.
- **Modèle** : en plus de l'auteur et de la date d'ajout, `updated_by` / `updated_at` (nuls tant que rien n'a changé)
  pour les stickers et les emoji ; la fiche montre « Ajouté par … le … » et, après une modification, « Modifié par …
  le … ».
- **Limites** : 60 stickers et 100 emoji par salon, **toujours affichées** ; une bibliothèque pleine **refuse** l'ajout
  avec un message clair (plus de retrait silencieux) ; trop de fichiers en attente : la liste d'ajout bloque
  (« 1 place libre : retire 2 stickers de la liste »).
- **Formats** : ceux des images d'aujourd'hui ; un **GIF** (animé) peut être un sticker ou un emoji, animation gardée.
- **L'application** : deux onglets « Stickers n/60 » et « Emoji n/100 » ; recherche sur l'onglet Emoji seulement ; un
  **bouton de tri** (emoji : date, nom ou format ; stickers : date ou format ; « format » groupe les GIF et les images
  fixes ; croissant ou décroissant ; par défaut le plus récent d'abord) ; « Ajouter » ouvre le sélecteur de fichiers,
  le glisser-déposer et le collage (l'application ayant le focus) font pareil ; plusieurs fichiers vont dans une
  **liste de revue** (par fichier : Sticker/Emoji, l'onglet ouvert par défaut ; l'aperçu à la taille finale ; pour un
  emoji, un nom proposé d'après le fichier et vérifié ; pour un sticker, « Envoyer aussi dans le chat », un message
  par sticker) ; une grille de tuiles ; un clic ouvre la **fiche à la place de la grille**, « Tous les … » pour revenir,
  à toutes les largeurs.
- **Actions** : sticker → **Envoyer** (tout de suite) et Supprimer ; emoji → **Envoyer** (`:nom:` tout de suite),
  **Insérer** (`:nom:` dans le champ du chat, le tiroir du chat ouvert s'il est fermé), Renommer (sur place) et
  Supprimer. Hors ligne, les actions sont grisées et la liste de revue n'est pas gardée.
- **Effets dans le chat** : renommer un emoji **réécrit ses usages** (`:ancien:` → `:nouveau:` dans les messages du
  salon et dans les réactions) ; supprimer un emoji laisse le texte `:nom:`, qui **se rebranche** sur un emoji recréé
  plus tard sous ce nom (voulu) ; supprimer un sticker laisse « Sticker plus disponible ».
- **Annonces** : « Léa a renommé :ouf: en :pfiou: » et « Léa a supprimé l'emoji :ouf: », où les noms sont du **texte
  littéral**, jamais l'image, jamais réécrits par un renommage suivant ; les emoji ne sont pas bloqués dans les messages
  système en général ; l'annonce de l'ajout d'un emoji reste ; aucune annonce pour les stickers.
- **Grands emoji** : un message fait seulement d'emoji (standard ou personnalisés), **1, 2 ou 3** (voir les décisions
  après l'essai), les montre en plus grand ; le seuil est une seule constante nommée.
- **Chat** : la ✕ qui supprimait un sticker du panneau des stickers disparaît ; un bouton « Gérer » y ouvre
  l'application (et sous la fenêtre d'emoji).
- **Bibliothèque** : dans toute fenêtre (`Modal`, `ConfirmDialog`), quand les boutons ne tiennent pas sur une ligne, ils
  passent **l'un sous l'autre**, chacun sur toute la largeur — automatiquement, sans réglage par fenêtre ; montré
  dans `?kit`.

## Décisions de l'utilisateur après l'essai (2026-12-03)

- **Grands emoji : 1, 2 ou 3.** Un message fait seulement d'emoji (standard ou personnalisés), de 1 à 3, les montre en
  plus grand ; plus de 3, ou avec du texte : taille normale. La taille, au choix de l'agent : un compromis entre le
  petit emoji et le sticker (128 px), autour de 48 px, la même pour un emoji standard et un emoji personnalisé.
- **Les emoji personnalisés en image dans le champ du chat.** Un `:nom:` complet d'un emoji du salon s'affiche dans le
  champ comme son image (tapé, pris dans les suggestions, la fenêtre d'emoji, « Insérer ») ; l'effacer (Retour arrière,
  Suppr) retire l'emoji entier d'un coup ; le message envoyé ne change pas (le texte `:nom:`) ; un nom qui n'est pas
  (ou plus) un emoji du salon reste du texte. Les codes standard deviennent toujours le caractère Unicode. Tout ce que
  fait le champ d'aujourd'hui continue de marcher. Le champ `<input>` ne peut pas montrer d'image : un champ riche.
- **Migrations** : elles s'appliquent déjà seules au démarrage du serveur ; il manque un **garde-fou en CI** contre un
  oubli de `pnpm db:generate` (le schéma changé sans migration), lancé par `pnpm check`, sans toucher au vrai dossier
  `drizzle/`.

## What Changes

- **Données** : `stickers.created_at`, `updated_by`, `updated_at` ; `custom_emoji.id` (un identifiant stable, le
  renommage garde l'emoji), `updated_by`, `updated_at` ; une migration.
- **Protocole** : `StickerView` et `EmojiView` complets (identifiant, taille, poids, animé, auteur, dates) ; intentions
  `emoji:rename`, `emoji:remove` ; `sticker:remove` gardée ; `LIBRARY_LIMITS` (60, 100). Rien n'est publié depuis le
  protocole 2 : `PROTOCOL_VERSION` reste 2 ; les empreintes de `protocol.test.ts` mises à jour exprès.
- **Serveur** : limites refusées, renommage et suppression d'un emoji (réécriture des messages et des réactions, annonces
  à noms littéraux), suppression d'un sticker détachée des messages du salon ; la reprise du chat d'un appareil rafraîchit
  aussi les messages réécrits depuis.
- **Interface** : l'application `features/stickers/` ; le registre la passe en « prête » ; le chat : grands emoji,
  noms littéraux des annonces, « Gérer », plus de ✕ ; `design/` : `ImageGrid` (légende, badge GIF, taille des tuiles),
  `MenuItem` coché, icônes `sort` et `check`, `ModalButtons` empilés à l'étroit.
- **Champ du chat** : `RichInput` (`design/`), un champ d'une ligne qui montre les `:nom:` du salon en image, sa valeur
  restant le texte ; le champ du chat et celui de la réponse de la visionneuse le prennent.
- **Outils** : `pnpm db:check` (dans le `lint` du serveur, donc `pnpm check` et la CI) échoue quand `schema.ts` a changé
  sans migration.

## Impact

- Specs : `stickers-app` (nouvelle) ; `chat-activity` (cinq exigences modifiées, deux ajoutées : « Grands emoji »,
  « Emoji personnalisés dans le champ du chat ») ; `personal-apps` (registre) ; `ui-library` (deux exigences
  ajoutées) ; `repo-and-secrets` (« Aucune migration oubliée »).
- Code : `apps/server/src/chat/` (bibliothèque, réécriture), `src/db/schema.ts` et `drizzle/0011_*` ;
  `packages/shared` (protocole, réécriture d'un nom d'emoji) ; `apps/web/src/features/stickers/`, `features/chat/`,
  `features/apps/registry.ts`, `design/`, `lib/` ; e2e : une étape de la suite `run`.
- Après l'essai : `design/composites/RichInput.tsx` et `rich-input-dom.ts` (une exception `DOM_BUILD`),
  `features/chat/composer/`, `features/chat/viewer/ReplyBar.tsx`, `lib/emoji.ts`, `lib/rich-text.ts` ;
  `apps/server/scripts/check-migrations.mjs` ; les étapes e2e qui lisent le champ (`data-name="text"`).

## Choix par défaut (à confirmer)

- Le seuil des grands emoji : **3** (`BIG_EMOJI_MAX`), décidé après l'essai (le premier choix était 2).
- Boutons empilés : l'action **en haut**, « Annuler » dessous (l'ordre de lecture d'une alerte mobile).
- L'avertissement « pas par toi » suit l'**auteur** (`added_by`) seulement ; un élément d'un ancien joueur (compte
  supprimé) compte comme celui d'un autre (« un ancien joueur »).
- Le tri choisi et l'onglet ouvert sont gardés dans la mémoire de l'application (par salon) ; la fiche ouverte aussi.
- « Insérer » écrit `:nom: ` (avec une espace) au curseur du champ du chat.
- Un sticker dont l'image est déjà dans la bibliothèque n'est pas ajouté deux fois (comme aujourd'hui) : il ne prend
  pas de place.
- Liste de revue : « Envoyer aussi dans le chat » **décoché** au départ ; le bouton du bas dit « Ajouter l'image » pour
  un seul fichier, « Ajouter les N » sinon ; un fichier qui n'est pas une image lisible bloque l'envoi jusqu'à ce qu'on
  l'écarte (✕) ; un refus du serveur (nom pris entre-temps, bibliothèque pleine) reste sur sa carte et se retente au
  prochain « Ajouter ».
- Le bouton de tri montre le nom court de l'ordre (« Récents », « Anciens », « A → Z », « Z → A », « GIF »,
  « Fixes ») ; la recherche ignore la casse et les `:` tapés autour d'un nom.
- « Envoyer » (sticker ou emoji) confirme par une bulle « Sticker envoyé » / « Emoji envoyé ».

## Choix par défaut après l'essai (à confirmer)

- Grands emoji : **48 px** de haut, un emoji standard comme un personnalisé ; l'interligne suit (pas de saut entre
  deux lignes de grands emoji).
- Le champ reste **sur une ligne** (le texte défile sous le curseur, comme l'`<input>`) ; une image du champ a la taille
  d'un emoji du texte, son `:nom:` en infobulle.
- Le champ de **réponse de la visionneuse** prend le même composant (les mêmes suggestions, donc les mêmes images).
- Un texte collé sur plusieurs lignes s'écrit sur une ligne (chaque saut de ligne devient une espace), tronqué aux 500
  caractères ; un texte déposé s'écrit au point de dépôt.
- Ctrl+Z / Ctrl+Y (ou Ctrl+Maj+Z) : l'historique du champ, la frappe regroupée par pause d'une seconde ; un texte écrit
  par le chat (une suggestion prise, l'envoi, un brouillon) le remet à zéro, comme pour l'`<input>` dont la valeur est
  posée par le script.
- Les étapes e2e trouvent le champ par `[data-name="text"]` (un `div` n'a pas d'attribut `name`).
