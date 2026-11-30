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
  galerie, pas de ← →).
- **Le fond** : tout le panneau sous son en-tête est assombri (sombre, translucide), par-dessus le volet de gauche et
  l'activité en cours, comme le screamer ; l'en-tête reste visible. Transitions : l'image grandit depuis sa vignette à
  l'ouverture, tout s'efface à la fermeture ; rien ne bouge avec « Animations réduites » (`prefers-reduced-motion`).
- **Fermer** : un clic sur le fond (jamais sur l'image, même agrandie au-delà de sa place, ni sur un contrôle), le ✕
  rond au-dessus du coin haut droit de l'image, Échap. Le focus reste dans la visionneuse et revient à la vignette.
- **Contrôles** (boutons ronds sombres éclaircis, effet verre ; pastilles carrées arrondies pour les groupes), sous
  l'image : à gauche la pastille **zoom** (−, +, « Recentrer ») et à sa droite la pastille **rotation** (⟲ 90°, ⟳ 90°,
  « Remettre droit ») ; à droite **Copier l'image**, **Télécharger** (un petit menu : « WebP (tel quel) » et « PNG »
  pour une image fixe, « WebP (tel quel) » et « GIF » pour une image animée, « GIF » seul pour un GIF d'un
  fournisseur) et **Ouvrir dans un nouvel onglet** (la grande version).
- **Zoom** : molette et pincement du pavé tactile (Ctrl + molette) sur l'image, autour du pointeur, sans zoomer la page
  ni le panneau ; `+`, `-`, `0` au clavier ; jamais sous l'ajustement de base ; glisser déplace l'image zoomée
  (souris, doigt) ; double-clic sur l'image : ajustée ↔ couvrant toute la zone assombrie. Ctrl + / Ctrl − (le zoom du
  navigateur) ne sont pas interceptés (accepté par l'utilisateur).
- **Rotation** : une poignée à chaque coin de l'image (au survol, au focus) la tourne librement ; la pastille tourne
  d'un quart de tour et remet droit. Zoom et rotation servent à regarder : jamais enregistrés.
- **Copier** : l'image en PNG dans le presse-papiers, tournée du quart de tour en cours (la rotation libre et le zoom
  ignorés) ; un Toast « Image copiée » ou la raison d'un refus. **Télécharger** : toujours l'image d'origine (sans
  rotation), par le serveur (`GET /media/:id/download?as=…`, de `update-image-formats`), le GIF d'un fournisseur
  directement chez lui.
- **L'encart** en haut à gauche du fond : l'auteur (son nom à sa couleur), l'heure (`Timestamp`, la date complète en
  infobulle) et le texte du message, replié sur une ligne et déplié au survol ; un clic l'épingle ouvert.
- **Répondre** : en bas au centre, une barre vitrée opaque (la largeur du champ du chat) : un champ, « + » (les emoji
  seulement), « Envoyer ». L'envoi est une **réponse au message de l'image** (mentions comme dans le champ du chat, ni
  commande ni pièce jointe) ; un **seul emoji** (et rien d'autre) devient une **réaction** au message. La visionneuse
  reste ouverte (plusieurs réponses, zoom et rotation gardés), le champ se vide, un Toast confirme. Rien n'est gardé
  sur l'appareil.
- **Image retirée** pendant qu'on la regarde (son auteur la retire, le message disparaît) : la visionneuse se ferme et
  un Toast dit « L'image que tu regardais vient d'être retirée : elle n'est plus disponible. ».
- **La bibliothèque** : `Lightbox` (le calque assombri, modal, sur la zone de son parent), `Toolbar` (une pastille de
  boutons, parcourue aux flèches) ; `IconButton` prend `shape="round"`, `tone="glass"` et `tip` (l'infobulle de la
  bibliothèque au lieu de celle du navigateur) ; une surface `glass` partagée ; la profondeur `--z-viewer`.

## Impact

- Specs : `chat-activity` (exigences ajoutées : la visionneuse, ses gestes, ses actions, l'encart, la réponse,
  l'image retirée) ; `ui-library` (`Lightbox`, `Toolbar`, le bouton rond vitré).
- `apps/web` : `features/chat/viewer/` (la visionneuse, son `model.ts` testé : ajustement, zoom autour d'un point,
  déplacement borné, couverture, rotation, plan du canevas de copie, détection d'une image animée), le déclencheur
  dans `MediaBox` et `LinkPreview`, `app/store.ts` (`viewer`, `toast`), `app/App.tsx` ; `design/` (`Lightbox`,
  `Toolbar`, `IconButton`, `glass.css`, jetons) et leurs sections `?kit` et tests ; `lib/emoji.ts` (`singleEmoji`).
- `packages/shared` : rien ici ; `MediaView.full` (la grande version) vient d'`update-image-formats` — tant qu'il
  manque, la visionneuse montre `src`.
- `apps/extension` : rien à changer (le cadre du panneau a déjà `allow="clipboard-write"`, décision 6).
- `tests/e2e` : `run/image-viewer.mjs` dans la suite `run`.

## Questions ouvertes

- **Pincement au doigt** (deux doigts sur un écran tactile) : non traité ici (glisser déplace, le double-tap bascule
  ajustée / couvrante) ; à ajouter si l'usage le demande.
- **Une réaction déjà mise** : un seul emoji que j'ai déjà mis en réaction n'est pas retiré (la réaction du chat
  bascule) ; le Toast dit « Tu as déjà mis cette réaction. ». À confirmer.
- **Une petite image** n'est jamais agrandie au-delà de sa taille réelle à l'ouverture (elle reste nette) ; le zoom et
  le double-clic l'agrandissent. À confirmer à l'usage.
- **L'en-tête** du panneau reste visible et utilisable (fermer le panneau, ouvrir les réglages : ils passent sous la
  visionneuse) ; le focus, lui, reste dans la visionneuse. À confirmer.
