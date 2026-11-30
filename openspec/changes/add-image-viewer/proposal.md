## Why

Une image du chat se voit en vignette (300 × 220 px au plus) : impossible d'en lire un détail, de la tourner, de la
copier ou de la télécharger. L'utilisateur demande (MEDIA-001, 2026-11-30) une **visionneuse** dans le panneau : un
clic sur une image l'ouvre en grand sur un fond assombri, avec zoom, déplacement, rotation, copie, téléchargement,
l'auteur et le texte du message, et une barre pour lui répondre sans quitter l'image. Le changement voisin
`update-image-formats` (formats acceptés, deux tailles par image) fournit la grande version et le téléchargement
converti ; ce changement les affiche et s'en sert.

## What Changes

- **Ouvrir** : un clic (ou Entrée, l'image prenant le focus) sur une image du chat, un GIF (envoyé ou d'un
  fournisseur) ou l'image d'un aperçu de lien ouvre la visionneuse ; jamais un sticker ; une image à la fois (pas de
  galerie, pas de ← →). Une petite image s'ouvre agrandie au moins jusqu'à la moitié du plus petit côté de la plus
  grande boîte (son grand côté), pour ne pas paraître minuscule.
- **Le fond** : tout le panneau sous son en-tête est assombri (sombre, translucide), par-dessus le volet de gauche et
  l'activité en cours, comme le screamer ; l'en-tête reste visible. Transitions : l'image grandit depuis sa vignette à
  l'ouverture, tout s'efface à la fermeture ; rien ne bouge avec « Animations réduites » (`prefers-reduced-motion`).
- **Fermer** : un clic sur le fond (jamais sur l'image, même agrandie au-delà de sa place, ni sur un contrôle), le ✕
  rond au-dessus du coin haut droit de la boîte de référence, Échap. Le focus reste dans la visionneuse et revient à la vignette.
- **Contrôles** (boutons ronds sombres éclaircis, effet verre ; pastilles carrées arrondies pour les groupes), placés
  d'après une **boîte de référence paysage** (3:2, la plus grande qui tient dans la zone, jamais d'après l'image :
  les mêmes places pour toute image, retour du 2026-11-30) : les pastilles **zoom** (−, +, « Recentrer ») et
  **rotation** (⟲ 90°, ⟳ 90°, « Remettre droit »), verticales, en colonne au bord gauche de la zone ; sous le coin bas
  droit de la boîte **Copier l'image**, **Télécharger** (un petit menu : « WebP (tel quel) » et « PNG »
  pour une image fixe, « WebP (tel quel) » et « GIF » pour une image animée d'au plus 60 images — au-delà le WebP
  seul, avec une note —, « GIF » seul pour un GIF d'un fournisseur ; le fichier nommé
  `slopesque-<auteur>-<date>.<ext>` par le panneau) et **Ouvrir dans un nouvel onglet** (la grande version).
- **Zoom** : molette et pincement du pavé tactile (Ctrl + molette) sur l'image, autour du pointeur, sans zoomer la page
  ni le panneau ; `+`, `-`, `0` au clavier ; jamais sous l'ajustement de base ; glisser déplace l'image zoomée
  (souris, doigt) ; double-clic sur l'image : ajustée ↔ couvrant toute la zone assombrie. Ctrl + / Ctrl − (le zoom du
  navigateur) ne sont pas interceptés (accepté par l'utilisateur).
- **Rotation** : une poignée à chaque coin de l'image (un petit point sombre, au survol, au focus) la tourne librement
  et la zoome selon sa distance au centre ; la pastille tourne d'un quart de tour (l'angle cumulé : jamais de retour
  en arrière en passant un tour) et remet droit (au multiple de 360° le plus proche). Zoom et rotation servent à regarder : jamais enregistrés.
- **Copier** : l'image en PNG dans le presse-papiers, tournée de l'angle en cours (rotation libre comprise, coins
  transparents ; le zoom ignoré) ; une animation envoyée par sa première image ; un GIF d'un fournisseur par son
  lien ; un Toast le dit, ou la raison d'un refus. **Télécharger** : toujours l'image d'origine (sans
  rotation), par le serveur (`GET /media/:id/download?as=…`, de `update-image-formats`), le GIF d'un fournisseur
  directement chez lui.
- **L'encart** en haut à gauche du fond, toujours ouvert : l'auteur (son nom à sa couleur) · l'heure (`Timestamp`, la
  date complète en infobulle), puis le texte du message ; sur le verre sombre des boutons ronds.
- **Répondre** : en bas au centre, une barre sur le même verre sombre (la largeur du champ du chat) : un champ, « + » (les emoji
  seulement), « Envoyer ». L'envoi est une **réponse au message de l'image** (mentions comme dans le champ du chat, ni
  commande ni pièce jointe) ; un **seul emoji** (et rien d'autre) devient une **réaction** au message, ou une réponse
  si je l'ai déjà mis. La visionneuse
  reste ouverte (plusieurs réponses, zoom et rotation gardés), le champ se vide, un Toast confirme. Rien n'est gardé
  sur l'appareil.
- **Image retirée** pendant qu'on la regarde (son auteur la retire, le message disparaît) : la visionneuse se ferme et
  un Toast dit « L'image que tu regardais vient d'être retirée : elle n'est plus disponible. ».
- **La bibliothèque** : `Lightbox` (le calque assombri, modal, sur la zone de son parent), `Toolbar` (une pastille de
  boutons, parcourue aux flèches) ; `IconButton` prend `shape="round"`, `tone="glass"` et `tip` (l'infobulle de la
  bibliothèque au lieu de celle du navigateur) ; une surface `glass` partagée, et `Glass` (un bloc sur cette surface :
  l'encart, la barre de réponse) ; la profondeur `--z-viewer`.
- **Le serveur** : `MediaView.frames` (le nombre d'images, posé à la conversion) ; le GIF refusé au-delà de 60 images.
  `gifRefOf` déduit le GIF standard d'un GIF de GIPHY gardé avant `GifRef.original`.

## Impact

- Specs : `chat-activity` (exigences ajoutées : la visionneuse, ses gestes, ses actions, l'encart, la réponse,
  l'image retirée) ; `ui-library` (`Lightbox`, `Toolbar`, le bouton rond vitré, `Glass`) ; `media-storage` (le GIF
  d'une longue animation).
- `apps/web` : `features/chat/viewer/` (la visionneuse, son `model.ts` testé : ajustement, zoom autour d'un point,
  déplacement borné, couverture, rotation, plan du canevas de copie, choix du téléchargement), le déclencheur
  dans `MediaBox` et `LinkPreview`, `app/store.ts` (`viewer`, `toast`), `app/App.tsx` ; `design/` (`Lightbox`,
  `Toolbar`, `IconButton`, `glass.css`, jetons) et leurs sections `?kit` et tests ; `lib/emoji.ts` (`singleEmoji`).
- `packages/shared` : `MediaView.frames`, `LIMITS.gifFrames`, `gifRefOf` (le GIF standard de GIPHY déduit) ; empreintes
  du protocole (version 2 inchangée : rien n'a été publié) ; `MediaView.full` (la grande version), `MediaView.animated`
  et `GifRef.original` viennent d'`update-image-formats`.
- `apps/server` : `media.frames` (migration), le refus du GIF d'une longue animation.
- `apps/extension` : rien à changer (le cadre du panneau a déjà `allow="clipboard-write"`, décision 6).
- `tests/e2e` : `run/image-viewer.mjs` dans la suite `run`.

## Questions ouvertes

- **Pincement au doigt** (deux doigts sur un écran tactile) : plus tard, avec un format mobile du panneau (décision du
  2026-11-30) ; glisser déplace, le double-tap bascule ajustée / couvrante, une poignée de coin zoome.
- **L'en-tête** du panneau reste visible et utilisable (fermer le panneau, ouvrir les réglages : ils passent sous la
  visionneuse) ; le focus, lui, reste dans la visionneuse. À confirmer.
- **Le placement des contrôles** : A (la capture de référence) est appliqué ; B et C ont été montrés en captures. À
  confirmer par l'utilisateur.
- **Un GIF de KLIPY gardé avant `original`** (en WebP) : pas de GIF déductible de son lien ; « WebP (tel quel) » seul.
