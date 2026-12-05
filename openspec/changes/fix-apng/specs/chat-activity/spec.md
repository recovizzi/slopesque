## MODIFIED Requirements

### Requirement: Copier, télécharger, ouvrir une image de la visionneuse
« **Copier l'image** » MUST mettre l'image dans le presse-papiers en **PNG**, tournée de l'**angle en cours**, quel
qu'il soit (quarts de tour et rotation libre ; le zoom ignoré) : le PNG a la taille de la boîte de l'image tournée, ses
coins transparents. Une **image animée envoyée** est copiée par sa première image (le Toast le dit : « Image copiée
(première image de l'animation) ») ; le **GIF d'un fournisseur** est copié par son **lien** (le GIF standard, sinon le
fichier montré, en texte) et le Toast dit « Lien du GIF copié ». Sinon le Toast MUST dire « Image copiée » ou, si le
navigateur refuse, pourquoi.

« **Télécharger** » MUST ouvrir un petit menu : « WebP (tel quel) » et « PNG » pour une image fixe ; « WebP (tel quel) »
et « GIF » pour une image animée envoyée d'au plus 60 images (`MediaView.frames`) ; au-delà, « WebP (tel quel) » seul et
une courte note dans le menu : « GIF indisponible pour une longue animation : télécharge-la en WebP. » ; « GIF » seul
pour le GIF d'un fournisseur. Le fichier MUST être l'image d'origine, sans la rotation ni le zoom ; pour une image animée, « WebP (tel quel) » MUST
être le **WebP animé gardé**, octet pour octet (toutes ses images, leurs durées, sa boucle), jamais une image
recalculée qui n'en garde qu'une : demandé au serveur
(`GET /media/:id/download?as=webp|png|gif`), sauf le GIF d'un fournisseur, pris directement chez lui (son GIF standard,
`GifRef.original` ; pour un GIF gardé avant ce champ — un récent, un favori, un ancien message —, déduit de son lien
quand le fournisseur le permet : GIPHY). Le fichier MUST être nommé par le panneau, qui connaît le message :
`slopesque-<auteur>-<date>.<ext>` (le nom actuel de l'auteur en minuscules, sans accents, en `[a-z0-9-]` ; la date et
l'heure du message dans le fuseau du joueur : `slopesque-lea-2026-11-30-1317.webp` ; sans lettre utilisable dans le nom,
`slopesque-<date>.<ext>`). Le nom du serveur (`slopesque-<id>.<ext>`) reste celui d'un lien direct. Un refus du
serveur MUST être dit tel quel dans un Toast.

« **Ouvrir dans un nouvel onglet** » MUST ouvrir la grande version (ou le lien du GIF) dans un nouvel onglet.

#### Scenario: Copier une photo tournée à la main
- **WHEN** Hugo tourne une photo de 1200 × 800 d'un quart de tour à droite, la tourne encore un peu à la main par un
  coin (30° en tout de plus), puis clique « Copier l'image »
- **THEN** le presse-papiers contient la photo en PNG tournée de 120°, dans un PNG à la taille de sa boîte tournée, aux
  coins transparents, et un Toast dit « Image copiée »

#### Scenario: Copier un GIF d'un fournisseur
- **WHEN** Hugo clique « Copier l'image » sur un GIF de GIPHY
- **THEN** le presse-papiers contient le lien du GIF et un Toast dit « Lien du GIF copié »

#### Scenario: Télécharger en PNG
- **WHEN** Hugo ouvre « Télécharger » sur une photo que Léa a envoyée le 30 novembre 2026 à 13:17 et choisit « PNG »
- **THEN** le navigateur télécharge la photo d'origine sous le nom `slopesque-lea-2026-11-30-1317.png`

#### Scenario: Une animation téléchargée telle quelle
- **WHEN** Hugo ouvre « Télécharger » sur une animation de 24 images envoyée par Léa et choisit « WebP (tel quel) »
- **THEN** le fichier téléchargé est le WebP animé du chat, 24 images, qui s'anime dans le navigateur

#### Scenario: Une longue animation
- **WHEN** Hugo ouvre « Télécharger » sur une animation envoyée de 150 images
- **THEN** le menu propose « WebP (tel quel) » seul et dit « GIF indisponible pour une longue animation : télécharge-la
  en WebP. »
