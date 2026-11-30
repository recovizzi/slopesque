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
le pincement à deux doigts (plus tard, avec un format mobile du panneau) ; intercepter le zoom du navigateur (Ctrl + /
Ctrl −).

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
(quarts de tour des boutons, **cumulés** : jamais ramenés entre 0 et 3) et `free` (degrés de la rotation libre).
L'angle montré est `quarter × 90 + free` : passer un tour complet ne fait jamais repartir l'image en arrière (270° puis
⟳ = 360°, la transition CSS va de 270 à 360) ; « Remettre droit » va au multiple de 360° le plus proche de l'angle
(`quarter` = 4 × arrondi(angle / 360), `free` = 0), par le plus court chemin. Un quart de tour garde la rotation libre
(⟳ tourne toujours de 90° exactement).

La **plus grande boîte** (`maxBox`) est la zone moins ses marges (en haut 56 px pour l'encart et le ✕, en bas 128 px
pour les contrôles et la barre de réponse, 16 px sur les côtés). L'ajustement de base contient l'image tournée de ses
quarts de tour dans cette boîte, sans dépasser sa taille réelle ; une petite image est agrandie jusqu'à ce que son plus
grand côté atteigne la **moitié du plus petit côté de la boîte** (`MIN_SHARE` = 0,5), jamais au-delà de la boîte.
Pourquoi la moitié : à la largeur habituelle (une boîte d'environ 750 × 390 px), une image de 64 à 190 px s'affiche à
≈ 195 px, assez pour la lire sans la confondre avec la vignette (300 × 220 px au plus dans le chat) ; au-delà d'un
agrandissement de 3 environ, une petite image devient floue, et la moitié le limite pour les images courantes
(une icône de 32 px reste un cas rare). Le grand côté plutôt que le petit : une bande de 400 × 20 n'est pas étirée
à 4 000 px avant d'être ramenée à la boîte.

Le zoom autour d'un point garde ce point sous le pointeur ; le déplacement est borné (plus petite que la zone : l'image
y reste entière ; plus grande : elle la couvre, sans bord vide) ; « couvrir » met l'image à l'échelle qui remplit
toute la zone assombrie, centrée. Une **poignée de coin** tirée tourne l'image (l'angle du pointeur autour du centre)
et la zoome du rapport des distances au centre (fin / début), borné comme la molette (jamais sous l'ajustement) : le
coin suit le pointeur.

**Le ✕ et les contrôles sont placés d'après une boîte de référence paysage, jamais d'après l'image** (`reference`,
`places` ; retours de l'utilisateur du 2026-11-30 : second tour, « taille max = taille maximum d'image avec le
placement dans les angles », puis, ayant choisi la variante D : « le placement des boutons doit être similaire que
l'image soit portrait ou paysage, mais en gardant la dimension max de paysage, pour avoir un placement toujours
cohérent et responsive avec le format de la fenêtre »). La **boîte de référence** est la plus grande boîte de
proportions **3:2** qui tient dans la plus grande boîte (`maxBox`), centrée : toute sa hauteur à 3:2 quand la zone est
plus large, toute sa largeur sinon. 3:2 plutôt que 16:9 : c'est la photo usuelle, et la boîte reste plus étroite que celle
du panneau habituel (environ 1,7), ce qui garde ses coins (le ✕, les boutons ronds) bien à l'intérieur, loin de la
colonne des pastilles, y compris dans une fenêtre étroite. Le ✕ est au-dessus de son coin haut droit, la rangée des
boutons ronds (copier, télécharger, ouvrir : 108 px) sous son coin bas droit ; les pastilles de zoom et de rotation,
**verticales** (`Toolbar orientation="vertical"` : l'orientation est une propriété de la bibliothèque, pas un re-style
de `.toolbar`), l'une sous l'autre, en colonne collée au bord gauche de la zone (8 px), centrée sur la hauteur de la
boîte. Les marges latérales de la plus grande boîte passent à 56 px (8 px, 38 px de pastille, 8 px) pour que l'image
ne passe pas sous la colonne ; la boîte est ainsi centrée. L'image s'ouvre à sa propre taille ajustée (la taille
minimale d'une petite image comprise), indépendante des contrôles. Ni le zoom ni la rotation ne déplacent les
contrôles ; l'image passe dessous, d'où leur verre. Les contrôles restent dans la zone (à 360 px, la boîte de
référence fait 232 × 155 px). Le ✕ qui couvrirait l'encart (un long texte) passe juste à sa droite (mesuré), à la même
hauteur ; la colonne qui le couvrirait descend sous lui.

Placements montrés en captures pour comparer : A (la rangée sous la plus grande boîte entière, premier tour), B (les
pastilles collées aux bords gauche et droit de la zone, en colonne), C (une rangée de boutons au-dessus de la barre de
réponse), E (les pastilles en rangée sous le coin bas gauche de l'image, les boutons ronds sous son coin bas droit,
d'après l'image : une rangée de 338 px centrée sous une image en hauteur), retirés du code ; D (les pastilles en colonne
sur le bord gauche) est le placement choisi. Remplacé : la règle de l'image étroite de E (`CONTROLS_MIN`, la rangée
centrée sous l'image). Rejeté : un zoom du
navigateur ou de la page (le panneau entier grandirait) ; `<img>` en taille réelle dans un défilement (pas de
rotation, pas de zoom au pointeur) ; placer les contrôles d'après l'image montrée (ils se resserraient au milieu sur
une petite image).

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

Copier lit l'image, la dessine sur un `OffscreenCanvas` tournée de l'**angle en cours** (quarts de tour et rotation
libre ; `rotatedCanvas` : le canevas a la taille de la boîte de l'image tournée, ses coins transparents) et en fait un
PNG. Une image animée envoyée donne sa première image (`createImageBitmap`), et le Toast le dit. Le GIF d'un
fournisseur n'est pas redessiné (son fichier vient d'ailleurs, et seule sa première image partirait) : son **lien**
(son GIF standard, sinon le fichier montré) est copié en texte, « Lien du GIF copié ».
`navigator.clipboard.write([new ClipboardItem({ 'image/png': promesse })])` est appelé tout de suite dans le clic
(la promesse se résout après) : l'activation par le geste n'expire pas pendant la lecture. Le cadre du panneau a déjà
`allow="clipboard-write"` (`panel-core.js`) ; aucune permission `clipboardWrite` dans le manifeste : elle afficherait
un avertissement à la mise à jour et désactiverait l'extension publiée jusqu'à l'accord du joueur, alors que le geste
suffit. Une page hôte qui interdit le presse-papiers à ses cadres (`Permissions-Policy`) fait échouer la copie : le
Toast le dit (« Le navigateur a refusé la copie… »). Rejeté : `document.execCommand('copy')` (texte seulement).

### 7. Télécharger : le fichier du serveur, le nom du panneau

`fetch(GET /media/:id/download?as=…)` (l'identifiant pris dans `src` : la route rend la grande version, sinon la
seule) puis un lien `download` sur l'objet reçu. Le **nom** est donné par le panneau, qui connaît le message :
`slopesque-<auteur>-<AAAA-MM-JJ-HHmm>.<ext>` (`downloadName` : le nom actuel de l'auteur décomposé en NFD, ses accents
retirés, en minuscules, tout autre signe remplacé par `-`, 32 signes au plus ; sans rien d'utilisable, pas d'auteur ;
l'heure du message dans le fuseau du joueur). Le serveur garde son `Content-Disposition`
(`slopesque-<id>.<ext>`) pour un lien direct (ouvert hors du panneau). Un refus du serveur (400 : format qui ne
convient pas, animation trop longue ; 429 : trop de téléchargements) est dit tel quel dans un Toast. Tous les serveurs
du protocole 2 ont la route : aucun repli sur l'appareil. Le GIF d'un fournisseur se télécharge chez lui
(`GifRef.original`, son GIF standard ; sans lui, le fichier montré) sous le même nom. Rejeté : naviguer vers la route
(une erreur remplacerait le panneau dans son cadre) ; le nom du serveur (il ne connaît que l'identifiant de l'image,
pas le message ni le fuseau du joueur).

### 8. La réponse réutilise le champ du chat

La barre de réponse prend les pièces du champ : `TextInput`, `useSuggestions` / `SuggestionList` et `useDraft` (les
suggestions d'emoji `:co` et de mentions `@`, sans commande : `plain`), `outgoing()` (le texte et ses mentions tels
qu'ils partent, extrait d'`useSend`), la fenêtre d'emoji. Un seul emoji (après les `:codes:`, un graphème emoji ou un
emoji du salon `:nom:`) part en réaction (`chat:react`), sauf si je l'ai déjà mis (une réaction ne se met qu'une fois :
il part alors en réponse, retour du 2026-11-30, plutôt qu'un Toast « déjà mise ») ; sinon `chat:send` avec `replyTo`. Rejeté : monter le
`Composer` entier (commandes, pièces jointes, brouillon gardé, barres de réponse et de modification : tout ce que la
visionneuse ne veut pas).

### 9. Verre : une seule surface

Une surface `glass` (`design/primitives/glass.css`) : encre sombre translucide sur la page floutée, texte et icônes
clairs, la même dans les deux thèmes, opaque sans `backdrop-filter` ; prise par `IconButton tone="glass"`, `Toolbar
tone="glass"` et `Glass` (un bloc : l'encart et la barre de réponse de la visionneuse, retour de l'utilisateur du
2026-11-30 : une seule surface, celle des boutons ronds, qu'il aime). Dedans, un champ (`TextInput`) est sombre, son
texte clair, son texte indicatif à la couleur atténuée de la surface. Les poignées de rotation sont de petits points
de la même encre (`--glass-tint`, un jeton), cerclés de clair. L'encart est toujours ouvert (auteur · heure, puis le
texte) : plus de repli au survol ni d'épingle. Rejeté : les panneaux du thème (clairs en thème clair, une deuxième
surface à côté des boutons sombres).

### 10. Une longue animation n'est pas convertie en GIF

`MediaView.frames` (toujours envoyé) : le nombre d'images du fichier gardé, posé à la conversion (`media.frames`,
migration ; 1 pour une image fixe, 0 pour ce qui n'est pas à nous ou plus là). La conversion en GIF ne se fait que
jusqu'à `LIMITS.gifFrames` = **60 images** : le banc d'essai (sharp, un fil, WSL2) mesure ≈ 50 ms par image d'un mème
480 × 270 (30 images : 1,5 s ; 60 : 2,9 s ; 90 : 4,0 s ; 120 : 5,7 s) et ≈ 80 ms en 640 × 360 (60 : 4,7 s ; 90 :
7,5 s ; 150 : 23 s). 60 images (2 à 3 s d'un mème à 20–25 images par seconde) gardent l'attente sous 5 s pour les
tailles courantes. Au-delà, le menu ne propose que le WebP, avec la note « GIF indisponible pour une longue animation :
télécharge-la en WebP. », et le serveur refuse `as=gif` (400) en comptant les images du vrai fichier. Rejeté :
`gifDownload: boolean` (une décision plutôt qu'un fait ; le nombre d'images sert aussi au panneau pour dire pourquoi).

### 11. Le GIF d'un fournisseur sans `original`

Cause du « pas de GIF » vu sur un GIF d'un fournisseur (2026-11-30) : la chaîne est juste quand `original` est là
(GIPHY `images.original.url`, KLIPY `file.hd.gif.url`, vérifié par des tests sur des réponses réalistes), mais un GIF
gardé **avant** ce champ — les GIF récents de l'appareil, les favoris du compte, un ancien message, une page en cache —
est complété par `gifRefOf` à `original: null`, et le menu ne proposait alors que « WebP (tel quel) ». `gifRefOf`
déduit désormais le GIF standard d'un lien GIPHY (`https://mediaN.giphy.com/media/<…>/<id>/<rendu>.<ext>` →
`…/<id>/giphy.gif`, le nom que GIPHY donne à l'original) ; un lien KLIPY déjà en `.gif` est son propre GIF. Un GIF
KLIPY en WebP sans `original` garde « WebP (tel quel) » (le nom de ses autres tailles ne se déduit pas de son lien).
