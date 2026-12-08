## ADDED Requirements

### Requirement: PNG animé (APNG)
Le serveur SHALL reconnaître un **APNG** à ses octets (un PNG dont le bloc `acTL` précède le premier `IDAT`) et le
garder **animé**, comme un GIF ou un WebP animé : toutes ses images, chacune à sa place, composées selon leur
disposition (`dispose_op`) et leur mélange (`blend_op`), avec leurs durées (une durée de 10 ms ou moins devient
100 ms, comme pour un GIF) et sa boucle, converties en **WebP animé** pour les usages qui gardent l'animation, comme
pour un GIF (image du chat, sticker, emoji, choix de sondage, atout animé), dans leurs tailles, leurs poids visés et leurs limites (images, durée, mégapixels, 50 Mo).
Pour un usage qui ne garde pas l'animation (la photo de profil ; l'image fixe d'un atout animé), sa **première image** (l'image
par défaut du PNG) est gardée, comme pour un GIF. Le décodage MUST être fait par le serveur (le panneau n'envoie que
le fichier reçu) et MUST refuser un APNG abîmé (blocs manquants, tailles ou décalages hors de l'image, trop d'images)
par « Ce fichier n'est pas une image lisible. », sans jamais planter le serveur. Ses images étant composées en mémoire,
un APNG MUST être refusé au-delà de **25 mégapixels** (largeur × hauteur × images gardées) par « Animation PNG trop
grande : réduis sa taille ou son nombre d'images. » ; au-delà de 100 mégapixels, c'est une image piège, illisible. Le
serveur MUST convertir au plus deux images à la fois, les autres attendant leur tour. Un PNG ordinaire ne change pas. Le
panneau MUST compter un APNG comme une animation dans l'aperçu d'un envoi.

#### Scenario: Un APNG dans le chat
- **WHEN** Léa envoie dans le chat un APNG de 12 images de 100 ms
- **THEN** l'image du chat est un WebP animé de 12 images de 100 ms, que Hugo voit animé

#### Scenario: Un APNG en photo de profil
- **WHEN** Léa choisit un APNG comme photo de profil
- **THEN** sa photo est la première image de l'APNG, fixe

#### Scenario: Un APNG abîmé
- **WHEN** Léa envoie un APNG dont un bloc `fcTL` déborde de l'image
- **THEN** l'envoi est refusé par « Ce fichier n'est pas une image lisible. »

#### Scenario: Un APNG trop grand
- **WHEN** Léa envoie dans le chat un APNG de 1000 × 1000 et 30 images (30 mégapixels)
- **THEN** l'envoi est refusé par « Animation PNG trop grande : réduis sa taille ou son nombre d'images. »
