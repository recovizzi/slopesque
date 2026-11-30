## Context

Le chat montre une image (`MediaView` : `src`, `w`, `h`, `kind` image / sticker / GIF), le GIF d'un fournisseur (son
lien, gardé sur l'appareil par `lib/gif-cache.ts`) et l'image d'un aperçu de lien (`LinkPreview.image`, une image à
nous). Les images à nous sont des WebP servis par `GET /media/:id` (CORS ouvert aux origines permises). Le panneau
est une page de l'extension dans un `<iframe>` posé par `panel-core.js` (`allow="clipboard-write"`), ou la fenêtre de
l'icône. Le changement voisin `update-image-formats` ajoute `MediaView.full` (la grande version, `null` sinon) et
`GET /media/:id/download?as=webp|png|gif` (en pièce jointe ; `png` pour une image fixe, `gif` pour une animée).

## Goals / Non-Goals

**Goals :** regarder une image en grand dans le panneau (zoom, déplacement, rotation), la copier, la télécharger,
l'ouvrir ailleurs, voir qui l'a envoyée, y répondre ou y réagir sans la quitter ; au clavier comme à la souris ; en
clair et en sombre ; à 360 px.

**Non-Goals :** une galerie (défiler les images du salon) ; enregistrer un zoom ou une rotation ; modifier l'image ;
le pincement à deux doigts (question ouverte) ; intercepter le zoom du navigateur (Ctrl + / Ctrl −).

## Decisions

### 1. Un état du store, une vue dans la coque

`viewer: { room, id, part: 'media' | 'preview' } | null` dans le store : le chat (dans le volet ou en scène) l'ouvre,
la coque (`App`) la montre dans `.main`, sous l'en-tête. La vue relit le message à chaque rendu : s'il n'est plus là,
ou si son image a disparu (retirée, expirée, aperçu sans image), elle se ferme avec le Toast ; un autre salon la ferme
sans rien dire. Rejeté : un état local au chat — le chat change de place (volet, scène) et le fond doit couvrir le
volet et l'activité.

### 2. `Lightbox` dans la bibliothèque, la visionneuse dans le chat

Le calque (fond assombri sur la zone de son parent positionné, `role="dialog"`, `aria-modal`, nommé, focus gardé et
rendu, Échap, clic sur le fond, fondu d'entrée et de sortie, rien sous « Animations réduites ») est générique :
`design/composites/Lightbox`. Le piège du focus de `Modal` passe dans `design/hooks.ts` (`useFocusTrap`), partagé par
les deux. La visionneuse (image, gestes, encart, réponse) vit dans `features/chat/viewer/`, sa logique pure dans
`model.ts`. Rejeté : un `Modal` élargi (fenêtre centrée sur tout le panneau, en-tête compris, sans fond réglable) ;
tout dans la fonctionnalité (le calque et ses règles d'accessibilité resservent).

Échap : écouté sur le document (avant la coque, qui sur `window` fermerait le panneau), ignoré quand un autre l'a déjà
traité (l'infobulle, la fenêtre d'emoji, le menu de téléchargement) ; la visionneuse le coupe tant que la fenêtre
d'emoji est ouverte (elle se ferme d'abord).

### 3. Une géométrie pure : ajustement, zoom, déplacement, couverture, rotation

L'état de vue : `scale` (≥ 1, relatif à l'ajustement), `x`, `y` (le décalage du centre de l'image), `quarter`
(quarts de tour des boutons) et `free` (degrés de la rotation libre). L'ajustement de base contient l'image tournée de
ses quarts de tour dans la zone laissée libre (une marge en haut pour le ✕ et l'encart, en bas pour les contrôles et
la barre de réponse), sans dépasser sa taille réelle. Le zoom autour d'un point garde ce point sous le pointeur ; le
déplacement est borné (plus petite que la zone : l'image y reste entière ; plus grande : elle la couvre, sans bord
vide) ; « couvrir » met l'image à l'échelle qui remplit toute la zone assombrie, centrée. Les contrôles et le ✕ sont
placés d'après l'ajustement de base, pas d'après le zoom : ils ne bougent pas quand l'image grandit, elle passe dessous
(d'où leur verre). Rejeté : un zoom du navigateur ou de la page (le panneau entier grandirait) ; `<img>` en taille
réelle dans un défilement (pas de rotation, pas de zoom au pointeur).

### 4. La molette en écouteur non passif

React pose `wheel` en passif : `preventDefault` n'y empêche rien. L'écouteur est posé à la main
(`addEventListener('wheel', …, { passive: false })`) sur l'image ; il empêche le défilement du chat dessous et le zoom
de page (Ctrl + molette, le pincement du pavé tactile). Le zoom du navigateur au clavier (Ctrl + / Ctrl −) n'est pas
intercepté : accepté par l'utilisateur (2026-11-30).

### 5. Image animée ou fixe : le serveur le dit

`MediaView.animated` (toujours envoyé, posé par le serveur à la conversion : plus d'une image ; un GIF d'un
fournisseur l'est toujours) choisit le menu « Télécharger » (« GIF » ou « PNG »). La visionneuse ne lit plus l'en-tête
du fichier (réconciliation avec `update-image-formats`, 2026-11-30). L'image d'un aperçu de lien est dite fixe : si
elle était animée, le serveur refuse le PNG en clair et le Toast le dit.

### 6. Copier : `ClipboardItem` avec une promesse, sans permission nouvelle

Copier lit l'image, la dessine sur un `OffscreenCanvas` tournée du quart de tour en cours et en fait un PNG.
`navigator.clipboard.write([new ClipboardItem({ 'image/png': promesse })])` est appelé tout de suite dans le clic
(la promesse se résout après) : l'activation par le geste n'expire pas pendant la lecture. Le cadre du panneau a déjà
`allow="clipboard-write"` (`panel-core.js`) ; aucune permission `clipboardWrite` dans le manifeste : elle afficherait
un avertissement à la mise à jour et désactiverait l'extension publiée jusqu'à l'accord du joueur, alors que le geste
suffit. Une page hôte qui interdit le presse-papiers à ses cadres (`Permissions-Policy`) fait échouer la copie : le
Toast le dit (« Le navigateur a refusé la copie… »). Rejeté : `document.execCommand('copy')` (texte seulement).

### 7. Télécharger : le fichier du serveur, son nom

`fetch(GET /media/:id/download?as=…)` (l'identifiant pris dans `src` : la route rend la grande version, sinon la
seule) puis un lien `download` sur l'objet reçu, nommé comme le serveur le dit (`Content-Disposition`, lisible depuis
le panneau : `Access-Control-Expose-Headers`). Un refus du serveur (400 : format qui ne convient pas ; 429 : trop de
téléchargements) est dit tel quel dans un Toast. Tous les serveurs du protocole 2 ont la route : aucun repli sur
l'appareil (le PNG dessiné sur un canevas et le Toast « ce serveur ne convertit pas » sont retirés). Le GIF d'un
fournisseur se télécharge chez lui (`GifRef.original`, son GIF standard ; sans lui, le fichier montré). Rejeté :
naviguer vers la route (une erreur remplacerait le panneau dans son cadre).

### 8. La réponse réutilise le champ du chat

La barre de réponse prend les pièces du champ : `TextInput`, `useSuggestions` / `SuggestionList` et `useDraft` (les
suggestions d'emoji `:co` et de mentions `@`, sans commande : `plain`), `outgoing()` (le texte et ses mentions tels
qu'ils partent, extrait d'`useSend`), la fenêtre d'emoji. Un seul emoji (après les `:codes:`, un graphème emoji ou un
emoji du salon `:nom:`) part en réaction (`chat:react`) ; sinon `chat:send` avec `replyTo`. Rejeté : monter le
`Composer` entier (commandes, pièces jointes, brouillon gardé, barres de réponse et de modification : tout ce que la
visionneuse ne veut pas).

### 9. Verre

Une surface `glass` (`design/primitives/glass.css`) : encre sombre translucide sur la page floutée, texte blanc, la
même dans les deux thèmes, opaque sans `backdrop-filter` ; prise par `IconButton tone="glass"` et `Toolbar
tone="glass"`. L'encart et la barre de réponse sont des panneaux du thème, presque opaques et floutés, pour rester
lisibles quand l'image passe dessous.
