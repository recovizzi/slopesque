## ADDED Requirements

### Requirement: Publier un livre en ligne
La sortie **« Publier en ligne »** de l'étape Terminer SHALL mettre le livre en ligne, hébergé par le serveur de
Slopesque, à l'adresse `<domaine des livres>/<nom>/` pendant **30 jours** (`BOOKS_TTL_DAYS`). Le panneau MUST préparer
lui-même les textures (WebP), les sons (MP3) et le manifeste, puis les envoyer ; le serveur MUST assembler la page du
livre. Le domaine est celui de la configuration du serveur (`BOOKS_PUBLIC_URL`), jamais choisi par l'auteur ni écrit
dans le dépôt. Publier MUST NOT toucher aux autres sorties (HTML, EPUB, PDF, `.mph`), qui restent dans le panneau et
n'envoient rien. Chaque publication réussie MUST créer une version du projet (« Publié le 14 déc. »).
Spec : F-145, F-122, F-125, D-11.

#### Scenario: Première publication
- **WHEN** Léa ouvre Terminer, choisit « Publier en ligne », garde le nom « pipo-le-petit-nuage » et appuie sur « Publier »
- **THEN** le livre est lisible à `<domaine des livres>/pipo-le-petit-nuage/`, la sortie dit « En ligne jusqu'au 13 janv. (encore 30 j) » et une version « Publié le 14 déc. » apparaît dans l'historique

#### Scenario: Télécharger ne publie rien
- **WHEN** Léa télécharge son livre en EPUB
- **THEN** aucune requête de publication ne part vers le serveur

### Requirement: Qui peut publier
Le serveur MUST n'accepter une publication (nom vérifié, ticket, prolongation) que d'un **compte membre d'au moins un
salon** ; un compte qui n'est dans aucun salon MUST être refusé, même s'il appelle le serveur sans le panneau. Retirer
ou prolonger un livre MUST être réservé au compte qui l'a publié. L'application étant personnelle, rien d'un livre
n'est montré au salon tant que l'auteur n'y envoie pas son lien.
Spec : F-145f, F-006, F-008, T-184.

#### Scenario: Compte sans salon
- **WHEN** un compte tout neuf, membre d'aucun salon, demande un ticket de publication au serveur
- **THEN** le serveur refuse et ne garde rien

#### Scenario: Le livre d'un autre
- **WHEN** Max demande à retirer le livre en ligne de Léa
- **THEN** le serveur refuse ; le livre reste en ligne

### Requirement: Publication indisponible et sa raison
Quand la publication est impossible, la sortie « Publier en ligne » MUST être grisée avec **sa raison dessous** (règle
5), les autres sorties restant utilisables : pas de domaine des livres configuré (« Ce serveur ne publie pas de livres.
Tu peux toujours les télécharger. ») ; stockage du serveur absent ou injoignable (« Publication indisponible pour le
moment. ») ; place du serveur à 98 % (« Le serveur est plein pour le moment. Tu peux toujours télécharger ton
livre. ») ; quota du compte (« Tu as déjà 5 livres en ligne : retires-en un, ou attends qu'il expire. ») ; livre trop
lourd (« 72 Mo, 60 au plus : baisse la définition des textures ou des sons. ») ; pas de connexion au serveur (« Pas de
connexion au serveur. Tu peux toujours télécharger ton livre. ») ; compte sans droit (« Pour publier, ton compte doit
être membre d'un salon. ») ; nom pris pendant l'envoi (« Ce nom vient d'être pris : choisis-en un autre. »). L'atelier
MUST continuer de fonctionner pendant une reconnexion ; seule la publication attend le serveur. Une raison connue
seulement du serveur (stockage, place, quota) MUST s'afficher au plus tard à la demande du ticket, sans envoi de
fichier. Le quota et le poids, que le panneau connaît (`hello.books`, « Mes livres en ligne », l'estimation du livre),
MUST bloquer **dans** la sortie : elle s'ouvre, « Publier » y est grisé avec la raison.
Spec : F-145d, F-145f, F-006, T-195c, R-06.

#### Scenario: Serveur sans domaine des livres
- **WHEN** Léa ouvre Terminer sur un serveur sans `BOOKS_PUBLIC_URL`
- **THEN** « Publier en ligne » est grisée avec « Ce serveur ne publie pas de livres. Tu peux toujours les télécharger. » et « Télécharger le livre (HTML) » marche

#### Scenario: Reconnexion en cours
- **WHEN** le panneau perd le serveur pendant que Léa dessine une page
- **THEN** elle continue de dessiner ; « Publier en ligne » dit « Pas de connexion au serveur. Tu peux toujours télécharger ton livre. » jusqu'au retour de la connexion

### Requirement: Limites d'un livre et d'un compte
Le serveur MUST appliquer ces limites, réglées par la configuration : **60 Mo par livre** (`BOOKS_MAX_MB`), **5 livres
en ligne par compte** (`BOOKS_PER_ACCOUNT`), 10 Mo par fichier, 10 publications par heure et par compte, 30
vérifications de nom par minute et par compte. Le panneau MUST comparer le poids du livre à la limite **avant**
l'envoi (estimation des textures et des sons) et ne rien envoyer s'il la dépasse ; le serveur MUST revérifier le poids
annoncé et le poids reçu, **au fil de l'envoi** : il compte, par envoi, les octets du manifeste, des fichiers déjà
gardés pour ce livre et de chaque fichier reçu, et MUST refuser le fichier qui ferait passer le total au-dessus de la
limite **avant de le stocker** (même message que le panneau : « N Mo, 60 au plus… »). Le poids n'est donc jamais
vérifié seulement à la fin. Une republication du même livre MUST NOT compter comme un livre de plus.
Spec : T-196, F-145d, F-145e, T-173, R-13, R-15.

#### Scenario: Livre trop lourd
- **WHEN** le livre de Léa pèse 72 Mo avec ses sons
- **THEN** « Publier » est grisé avec « 72 Mo, 60 au plus : baisse la définition des textures ou des sons. » et rien n'est envoyé

#### Scenario: Un envoi qui dépasse la limite en route
- **WHEN** un envoi annonce un poids léger mais envoie des fichiers dont le total passerait la limite du livre
- **THEN** le fichier qui ferait dépasser est refusé avec « N Mo, 60 au plus : baisse la définition des textures ou des sons. » sans être stocké, et les fichiers déjà reçus restent seuls dans le compartiment

#### Scenario: Le sixième livre
- **WHEN** Léa a 5 livres en ligne et veut en publier un sixième
- **THEN** le serveur refuse le ticket et la sortie dit « Tu as déjà 5 livres en ligne : retires-en un, ou attends qu'il expire. »

#### Scenario: Republier au quota
- **WHEN** Léa a 5 livres en ligne et republie l'un d'eux
- **THEN** la republication est acceptée

### Requirement: Ticket de publication par le WebSocket
Une publication SHALL commencer par une demande de **ticket** sur le WebSocket (`book:get-ticket { bookId, name, bytes,
fileCount }` : le livre s'il a déjà été publié par ce compte, le nom, le poids, le nombre de fichiers). Le serveur MUST
y vérifier : la publication activée, le droit du compte, le stockage joignable, la place sous 98 %, les limites, le
propriétaire du livre, le nom valide et libre ; il MUST rendre un ticket valable **15 minutes, pour un livre et un
compte** (`{ ok: true, ticket, bookId, name, url }`, `url` : l'adresse des routes HTTP de l'envoi). Un nom qui ne peut
pas être pris MUST être rendu comme une valeur, `{ ok: false, name, reason }`, comme le dit `book:check-name` ; les
autres refus sont des erreurs avec leur texte. Le code du compte MUST NOT passer dans une requête HTTP ; une requête
HTTP sans ticket valide MUST être refusée **sans que son corps soit lu**.
Spec : T-184, F-145f.

#### Scenario: Ticket expiré
- **WHEN** le panneau de Léa envoie un fichier avec un ticket demandé il y a 16 minutes
- **THEN** le serveur refuse sans lire le corps ; le panneau demande un nouveau ticket et reprend

### Requirement: Envoi par HTTP, seuls les fichiers manquants
Le manifeste et les fichiers SHALL passer par HTTP avec l'en-tête `X-Ticket` (le WebSocket refuse les gros messages) :
le manifeste d'abord (JSON, 2 Mo au plus, qui nomme chaque fichier par son SHA-256 nu, réécrit `f/<sha256>.webp` ou
`.mp3` par le serveur), auquel le serveur MUST répondre la liste des empreintes qu'il n'a pas encore pour ce livre ;
puis **un fichier par requête** (10 Mo au plus), dont l'empreinte du corps MUST être celle de l'adresse et figurer dans
le manifeste ; enfin la validation (`commit`), qui rend le livre en ligne, `{ reason: 'taken' }` ou `{ reason:
'missing', missing }`. Une republication MUST n'envoyer que les fichiers **changés** depuis la version en ligne. Les
fichiers d'un envoi abandonné MUST rester disponibles 1 heure (`BOOKS_UPLOAD_KEEP_MS`, que seuls les tests changent)
pour une reprise, puis être balayés. Les instants du protocole (publication, fin) sont en millisecondes.
Spec : T-184, F-145e, T-185.

#### Scenario: Republier après une page changée
- **WHEN** Léa corrige la page 7 d'un livre en ligne de 24 pages et appuie sur « Republier »
- **THEN** le serveur ne demande que les textures de la page 7 ; les autres ne sont pas renvoyées

#### Scenario: Empreinte fausse
- **WHEN** un client envoie un corps dont l'empreinte diffère de celle de l'adresse
- **THEN** le serveur refuse le fichier et ne le stocke pas

### Requirement: Progression, annulation et reprise
Pendant la publication, la sortie SHALL montrer la progression en deux temps, « Préparation des pages (6/14)… » puis
« Envoi (12 / 18 Mo)… » sur une jauge, avec **« Annuler »**. Annuler MUST arrêter l'envoi sans rien changer au livre en
ligne (l'ancienne version reste servie, ou rien s'il n'était pas publié). Une erreur en cours MUST dire « Le serveur ne
répond pas. Ton livre est intact ; réessaie plus tard. » avec **« Réessayer »**, qui reprend en ne renvoyant que ce qui
manque encore au serveur. Le projet sur l'appareil MUST NOT être touché par un échec de publication.
Spec : F-145, F-145e, T-216.

#### Scenario: Annuler pendant l'envoi
- **WHEN** Léa appuie sur « Annuler » à « Envoi (12 / 18 Mo)… » d'une republication
- **THEN** les lecteurs voient toujours l'ancienne version, et la sortie revient à son état d'avant

#### Scenario: Réessayer après une coupure
- **WHEN** la connexion tombe à 12 Mo sur 18 puis revient, et Léa appuie sur « Réessayer » dans l'heure
- **THEN** seuls les fichiers que le serveur n'a pas encore partent, puis le livre est en ligne

### Requirement: Bascule atomique
La nouvelle version d'un livre SHALL n'être servie qu'au **`commit`**, qui change le manifeste du livre en une seule
transaction : avant, les lecteurs MUST voir l'ancienne version entière ; après, la nouvelle entière, jamais un mélange
de pages. Les fichiers que la nouvelle version n'emploie plus MUST être supprimés **après** la bascule. Un `commit`
MUST être refusé tant qu'un fichier attendu par le manifeste manque.
Spec : F-147, T-185.

#### Scenario: Lire pendant une republication
- **WHEN** Hugo lit le livre de Léa pendant qu'elle republie une version dont la couverture change
- **THEN** il voit l'ancienne couverture jusqu'au `commit`, puis la nouvelle au rechargement de la page

### Requirement: Le serveur assemble la page du livre
Le serveur SHALL écrire lui-même la page d'un livre publié, avec le gabarit commun de `packages/book` et **son propre
lecteur**, construit dans l'image du serveur. Il MUST NOT accepter d'un joueur **ni HTML, ni script, ni feuille
de style** : seulement un manifeste JSON, des textures WebP et des sons MP3. Un script d'un joueur MUST NOT tourner
sur `<domaine des livres>`, et un livre n'emporte jamais son lecteur.
Spec : D-11, D-07, T-187, T-192.

#### Scenario: Un fichier HTML déguisé
- **WHEN** un client envoie une page HTML sous une empreinte annoncée comme texture
- **THEN** le serveur refuse le fichier ; rien de ce client ne sera servi comme page ou script

### Requirement: Validation du manifeste
Le serveur MUST valider le manifeste par son schéma Zod (règle 4) : types et longueurs, `lang` parmi `fr` et `en`,
couleurs `#RRGGBB`, nombre de pages cohérent, la **reliure** — relié, agrafé ou dos carré collé — cohérente avec le
reste (un livre relié porte la géométrie de son carton et la texture de sa tranche ; un livre agrafé, `null` pour les
deux ; un livre en dos carré collé, `null` pour le carton et la texture de son dos), chaque chemin de fichier égal à
une empreinte attendue, le son du bruit de page (`sound.pageTurnSoundId`, round r4) `null` ou l'identifiant d'un son
de `sound.sounds` ; un manifeste
invalide MUST être refusé en entier, avec un message clair dans le panneau, sans rien changer au livre en ligne.
Spec : T-193, T-184, D-17.

#### Scenario: Une reliure incohérente
- **WHEN** un client envoie un manifeste non relié qui porte une texture de tranche
- **THEN** le serveur le refuse en entier ; aucun fichier n'est demandé

#### Scenario: Un dos carré collé sans dos
- **WHEN** un client envoie un manifeste en dos carré collé sans texture de tranche, ou avec la géométrie d'un carton
- **THEN** le serveur le refuse en entier ; le même livre avec la texture de son dos et sans carton est accepté

#### Scenario: Un bruit de page inconnu
- **WHEN** un client envoie un manifeste dont `sound.pageTurnSoundId` ne nomme aucun son de `sound.sounds`
- **THEN** le serveur le refuse en entier ; le même manifeste avec l'identifiant d'un de ses sons, ou `null`, est accepté

#### Scenario: Langue inconnue
- **WHEN** un client envoie un manifeste avec `lang: "xx"`
- **THEN** le serveur le refuse ; aucun fichier n'est demandé

### Requirement: Fichiers validés par leurs octets
Chaque fichier envoyé MUST être vérifié par son contenu, jamais par son nom ni le type annoncé : une texture MUST être
un WebP (signature `RIFF….WEBP`, puis lecture de l'image, côté de 4096 px au plus) ; un son MUST commencer par `ID3` ou
une synchro de trame MP3. Tout autre fichier MUST être refusé. Le serveur MUST servir chaque fichier avec **le
`Content-Type` qu'il a fixé** (`image/webp`, `audio/mpeg`) et `X-Content-Type-Options: nosniff`.
Spec : T-193.

#### Scenario: Un faux son
- **WHEN** un client envoie un fichier texte annoncé comme son
- **THEN** le serveur le refuse ; le `commit` reste impossible tant que le vrai fichier n'est pas envoyé

#### Scenario: Le type servi
- **WHEN** Hugo charge une texture d'un livre publié
- **THEN** la réponse porte `Content-Type: image/webp` et `X-Content-Type-Options: nosniff`

### Requirement: Textes du joueur échappés
Tout texte d'un joueur (titre, nom d'auteur, texte d'accessibilité des pages) MUST n'entrer dans la page publiée
qu'**échappé** par le gabarit, y compris dans `<title>` et les balises Open Graph ; le lecteur MUST ne le poser que par
`textContent`. Le livre publié MUST NOT contenir de lien cliquable venu du joueur.
Spec : T-193, T-197, F-161, R-14.

#### Scenario: Un titre piégé
- **WHEN** Léa publie un livre intitulé `<script>alert(1)</script>`
- **THEN** la page et `og:title` montrent ce texte tel quel, et aucun script ne s'exécute

### Requirement: Versions du manifeste
Le manifeste SHALL porter sa version (`manifestVersion`) ; le lecteur du serveur MUST lire toutes les versions d'une
plage `[min, max]`. La version 2 porte la reliure (`hardcover`, `stapled`, `perfectBound`) ; la plage est `[2, 2]` :
seule la forme actuelle se lit (book-storage, « Les formes lues des fichiers »), le serveur ne monte aucun manifeste
et n'accepte que les noms de reliure actuels. Le serveur MUST refuser un manifeste plus récent que son lecteur
(« Le serveur n'est pas encore à jour pour publier ce livre. ») ou plus ancien que `min` (« Mets l'extension à
jour. »). Dès la première release, la plage MUST couvrir au moins les versions publiées depuis 30 jours, pour que tout
livre encore en ligne reste lisible après une mise à jour du serveur (sa politique sera décidée avec celle de la
compatibilité entre versions publiées).
Spec : T-192, D-07.

#### Scenario: Extension plus récente que le serveur
- **WHEN** Léa publie avec une extension dont le manifeste est en version 3 et que le serveur ne lit que jusqu'à 2
- **THEN** la sortie dit « Le serveur n'est pas encore à jour pour publier ce livre. » et rien n'est envoyé

#### Scenario: Un manifeste d'une forme de développement
- **WHEN** un client envoie un manifeste de version 1, ou de version 2 dont la reliure dit `softcover`
- **THEN** le serveur le refuse (version 1 : « Mets l'extension à jour. » ; reliure inconnue : « Manifeste invalide
  (binding…). ») avant de demander un fichier

#### Scenario: Mise à jour du serveur
- **WHEN** après la première release, le serveur passe à un lecteur qui lit les versions 2 à 3, alors qu'un livre en
  version 2 est en ligne depuis 10 jours
- **THEN** Hugo lit toujours ce livre

### Requirement: Identifiant interne et nom d'un livre
Un livre publié SHALL avoir **deux clés** : un identifiant interne (UUID tiré par le serveur au premier ticket, gardé
par le projet, préfixe de ses fichiers, jamais montré aux joueurs) et son **nom**, l'adresse publique. Le serveur MUST
vérifier qu'un livre déjà publié n'est republié que par son propriétaire ; un autre compte (qui a reçu le `.mph` de
Léa, par exemple) MUST recevoir un **nouvel** identifiant et choisir un nom libre. Un projet importé d'un `.mph` MUST
repartir sans publication.
Spec : D-16, T-195, F-127, F-144b.

#### Scenario: Le projet partagé à un ami
- **WHEN** Max importe le `.mph` du livre en ligne de Léa et le publie
- **THEN** le livre de Max a son propre identifiant et un autre nom ; celui de Léa ne change pas

### Requirement: Choisir le nom de l'adresse
À la première publication, et à « Publier de nouveau » quand l'ancien nom a été pris, la sortie SHALL montrer
`<domaine des livres>/` suivi d'un **champ de nom** pré-rempli par le slug du titre, et dessous « Qui connaît l'adresse
peut lire le livre. ». Pendant la saisie, le nom MUST être plié (voir Règles du nom) et sa disponibilité vérifiée auprès
du serveur ; le champ MUST dire « Libre », « Déjà pris par un livre en ligne », « Au moins 4 caractères : les noms plus
courts ne se réservent pas. », « Ce nom est réservé. » ou « 60 caractères au plus. ». « Publier » MUST rester grisé tant
que le nom n'est pas libre. Le nom de son propre livre en ligne MUST être dit libre. Une fois en ligne, l'adresse MUST
être en lecture seule ; pour changer de nom, l'auteur retire le livre puis le publie sous un autre nom.
Spec : F-145j, F-043, T-184.

#### Scenario: Pré-rempli par le titre
- **WHEN** Léa ouvre « Publier en ligne » pour son livre « Pipo, le petit nuage »
- **THEN** le champ propose « pipo-le-petit-nuage » et dit « Libre »

#### Scenario: Un nom trop court
- **WHEN** Léa tape « lou »
- **THEN** le champ dit « Au moins 4 caractères : les noms plus courts ne se réservent pas. » et « Publier » est grisé

### Requirement: Règles du nom
Un nom SHALL être plié par une même fonction pure, partagée par le panneau et le serveur : minuscules ; accents retirés
(`œ` → `oe`, `æ` → `ae`, `ß` → `ss`) ; espaces, `_`, `'`, `’` et `.` changés en `-` ; tout autre caractère retiré ;
tirets répétés réduits à un ; tirets de début et de fin ôtés. Le nom plié MUST suivre `^[a-z0-9]+(-[a-z0-9]+)*$` et
compter **4 à 60 caractères** ; sous 4, il MUST être refusé (les noms courts ne se réservent pas). Une liste fermée de
**noms réservés** (`admin`, `api`, `assets`, `static`, `media`, `embed`, `files`, `reader`, `lecteur`, `robots`,
`favicon`, `sitemap`, `index`, `www`, `mail`, `help`, `aide`, `about`, `contact`, `login`, `signup`, `settings`,
`slopesque`, `books`, `livres`, `livre`, `book`, `ma-petite-histoire`), comparée après pliage, MUST être refusée. Le
serveur MUST toujours replier et revérifier le nom reçu. Un nom ne contient jamais `_` : aucun conflit avec `/_/`.
Spec : T-195b.

#### Scenario: Pliage
- **WHEN** Léa tape « Pipo & Lou, l'Été ! »
- **THEN** le nom devient « pipo-lou-l-ete »

#### Scenario: Un nom réservé
- **WHEN** Léa tape « Livres »
- **THEN** le champ dit « Ce nom est réservé. »

#### Scenario: Le serveur replie
- **WHEN** un client envoie au ticket le nom « Pipo-LE-Nuage »
- **THEN** le serveur le traite comme « pipo-le-nuage »

### Requirement: Premier arrivé parmi les livres en ligne
Un nom SHALL appartenir au premier livre **en ligne** qui le prend : deux livres en ligne MUST NOT porter le même
nom. Le nom est vérifié pendant la saisie et au ticket, et **pris au `commit`** ; une course perdue MUST dire « Ce nom
vient d'être pris : choisis-en un autre. », les fichiers déjà envoyés restant 1 heure pour réessayer sous un autre nom.
Un nom MUST se libérer quand son livre est retiré et **à l'heure exacte** de son expiration, sans attendre le ménage
horaire.
Spec : T-195c, R-26.

#### Scenario: Deux auteurs, un nom
- **WHEN** Léa et Max valident en même temps deux livres sous « la-foret-bleue »
- **THEN** un seul est publié sous ce nom ; l'autre lit « Ce nom vient d'être pris : choisis-en un autre. » et ses fichiers attendent

#### Scenario: Un nom libéré à l'expiration
- **WHEN** le livre « la-foret-bleue » de Léa a expiré il y a 5 minutes, avant le ménage horaire
- **THEN** Max peut publier son livre sous « la-foret-bleue »

### Requirement: Prolonger, republier, publier de nouveau
**« Republier »** (après une modification) et **« Prolonger »** (sans rien renvoyer) SHALL remettre la fin à **30 jours
à partir d'aujourd'hui**, sans limite de fois, et **garder le nom**. Après l'expiration ou un retrait, **« Publier de
nouveau »** MUST reprendre l'ancien nom s'il est libre, sinon demander un nouveau nom (voir Choisir le nom de
l'adresse). Un livre qu'on ne prolonge pas MUST s'en aller seul après 30 jours.
Spec : F-145b, F-148, T-186, T-195c.

#### Scenario: Prolonger
- **WHEN** Léa appuie sur « Prolonger » le 4 janvier pour un livre qui expirait le 9 janvier
- **THEN** il expire le 3 février, à la même adresse, sans aucun envoi de fichier

#### Scenario: Nom repris entre-temps
- **WHEN** le livre de Léa a expiré, que Max a publié depuis sous le même nom, et que Léa appuie sur « Publier de nouveau »
- **THEN** la sortie lui demande un nouveau nom, le champ disant « Déjà pris par un livre en ligne »

### Requirement: État de publication d'un projet
Chaque projet SHALL montrer son état de publication, dans l'étape Terminer et sur sa carte de l'accueil : rien pour un
brouillon ; « En ligne · encore 12 j » (Terminer : « En ligne jusqu'au 9 janv. (encore 26 j) ») ; « En ligne · modifié
depuis » avec « Republier » quand le livre a changé après la publication ; « Expire dans 2 j » ; « Hors ligne depuis
le 3 déc. » avec « Publier de nouveau ». Le filtre de l'accueil MUST distinguer brouillon, en ligne, en ligne puis
modifié, et expiré. **3 jours** avant la fin d'un livre en ligne, un point rouge MUST paraître sur la bulle de
l'application.
Spec : F-145b, F-148, F-015, F-016, F-005c.

#### Scenario: Modifié après la publication
- **WHEN** Léa change une page d'un livre en ligne
- **THEN** sa carte dit « En ligne · modifié depuis » et Terminer propose « Republier »

#### Scenario: Bientôt la fin
- **WHEN** un livre de Léa expire dans 3 jours
- **THEN** sa carte dit « Expire dans 3 j » et la bulle de Ma Petite Histoire montre un point rouge

### Requirement: Mes livres en ligne
L'onglet Publier SHALL montrer **« Mes livres en ligne »** : les livres en ligne du compte, lus sur le serveur (titre,
lien, poids, date de fin), chacun avec « Copier le lien », « Prolonger » et « Retirer… », **y compris un livre dont le
projet n'est pas sur cet appareil**. La liste MUST suivre les prolongations et les retraits sans recharger. L'état du
livre sur cet appareil après « Prolonger » ou « Retirer… » (et après une publication) qui ne s'enregistre pas MUST être
dit d'un message bref, jamais comme un échec de l'action faite en ligne (décision 95, Q9-06 B).
Spec : F-145c.

#### Scenario: Un livre publié depuis un autre ordinateur
- **WHEN** Léa ouvre « Mes livres en ligne » sur un appareil qui n'a pas le projet de son livre publié ailleurs
- **THEN** le livre est dans la liste et elle peut le prolonger ou le retirer

#### Scenario: L'état local qui ne s'enregistre pas
- **WHEN** Léa prolonge un livre et que l'appareil refuse d'écrire son nouvel état
- **THEN** le livre est prolongé (la liste le dit) et un message bref dit que son état n'a pas été enregistré sur cet
  appareil

### Requirement: Retirer un livre
**« Retirer… »** SHALL demander confirmation (« Le lien ne marchera plus. Les aperçus déjà envoyés dans d'autres
applications peuvent y rester. » ; round r7, décision 108) puis retirer le livre **tout de suite** :
le serveur MUST supprimer sa ligne et ses fichiers, et son adresse MUST répondre « Ce livre n'est plus en ligne. ».
Supprimer un projet en ligne de l'accueil MUST aussi le retirer, après la confirmation qui le dit (« Il sera aussi
retiré de `<domaine des livres>`. »). Le nom MUST être libre aussitôt, et les aperçus que Slopesque gardait de son
adresse MUST s'effacer (voir Les aperçus de Slopesque suivent le livre). L'intention du protocole est `book:unpublish`.
Spec : F-149b, F-017, T-184.

#### Scenario: Retirer
- **WHEN** Léa confirme « Retirer… » pour « pipo-le-petit-nuage »
- **THEN** Hugo, qui recharge la page, lit « Ce livre n'est plus en ligne. Les livres publiés restent 30 jours. » ; la
  fiche du livre de Léa dit « Hors ligne depuis le … » avec « Publier de nouveau »

#### Scenario: Supprimer le projet
- **WHEN** Léa supprime de l'accueil le projet d'un livre en ligne et confirme
- **THEN** le projet disparaît de l'appareil et le livre de `<domaine des livres>`

#### Scenario: La confirmation dit ce qui reste ailleurs
- **WHEN** Léa appuie sur « Retirer… »
- **THEN** la confirmation dit « Le lien ne marchera plus. Les aperçus déjà envoyés dans d'autres applications peuvent
  y rester. »

### Requirement: Les aperçus de Slopesque suivent le livre
Le serveur SHALL effacer ses aperçus d'une adresse de livre quand elle cesse de mener à ce livre — retrait, ménage
d'un livre expiré, suppression par l'admin (`books:delete`), effacement de son compte (`accounts:delete`), ou un livre
republié sous un autre nom (pour l'ancien nom) : il MUST oublier l'aperçu qu'il gardait de cette adresse (Redis, `link-preview:`, sous toutes ses
formes) et MUST retirer l'aperçu (`data.preview`) de **tous** les messages du chat dont l'aperçu mène à ce nom sur
l'hôte des livres, dans tous les salons ; les salons ouverts MUST le voir aussitôt (`message-updated`). Une
republication sous le même nom MUST seulement oublier la clé Redis (le message suivant lit la nouvelle page). La purge
MUST NOT bloquer ni faire échouer le retrait (un échec est dit au journal), et marche sans Redis. Les cartes de ce livre
dans le chat MUST passer hors ligne aux mêmes moments (chat-activity « Carte d'un livre dans le chat »). Un autre lien du
message, son texte et ses réactions ne changent pas. Ce que les autres applications ont gardé ne s'efface pas : la
confirmation de « Retirer… » le dit (round r7, décision 108, Q10-04 A ; un nom repris ne montre jamais l'aperçu du
livre d'un autre).
Spec : F-149b, F-136, T-186.

#### Scenario: Retiré, l'aperçu part du chat
- **WHEN** Hugo a envoyé dans le salon le lien de « pipo-le-petit-nuage », avec son aperçu, et que Léa retire le livre
- **THEN** le message de Hugo reste, avec son lien, sans l'aperçu, chez tous les joueurs du salon, sans recharger

#### Scenario: Un nom repris
- **WHEN** le livre de Léa a expiré, que le ménage est passé, et que Max publie un autre livre sous le même nom
- **THEN** aucun message du chat ne montre plus la couverture du livre de Léa, et un nouveau message avec cette adresse
  reçoit l'aperçu du livre de Max

#### Scenario: Par la console
- **WHEN** l'admin lance `books:delete pipo-le-petit-nuage` pendant que le salon de Hugo est ouvert
- **THEN** le message de Hugo perd son aperçu dans le panneau de Hugo, sans recharger

### Requirement: Partager après la publication
Après une publication réussie, la sortie SHALL montrer l'adresse en lecture seule avec **« Copier »**, **« Ouvrir »**
(le livre dans un nouvel onglet du navigateur), le **QR code** du lien et **« Envoyer le lien dans le chat »**. Ce
dernier MUST envoyer dans le chat du salon **la carte du livre** (un message de la sorte `book`, intention
`book:send` : voir chat-activity « Carte d'un livre dans le chat » ; round r8, décision 112), le dire (« Lien envoyé
dans le chat ») et dire un refus ; il ne passe pas par le champ de saisie (round r6, décision 104). Le serveur MUST
vérifier que le joueur est dans un salon, que le livre est le sien et qu'il est en ligne, et MUST écrire lui-même les
données de la carte. Un lien de livre collé à la main reste un message ordinaire, avec l'aperçu de lien ordinaire. Le
champ de l'adresse MUST garder sa casse (minuscules).
Spec : F-145g, F-145i, F-007.

#### Scenario: Envoyer la carte
- **WHEN** Léa appuie sur « Envoyer le lien dans le chat »
- **THEN** le chat du salon montre, à Léa comme à Hugo, la carte du livre de Léa (couverture, titre, « Tata Léa · 24
  pages », « En ligne jusqu'au … », « Lire », « Copier le lien ») ; le champ de saisie du chat n'a pas changé

#### Scenario: Le livre d'un autre
- **WHEN** un panneau envoie `book:send` avec l'identifiant d'un livre qui n'est pas à ce joueur, ou d'un livre retiré
- **THEN** le serveur refuse (« Ce livre n'est pas le tien. », ou le livre n'est plus en ligne) et rien n'arrive dans
  le chat

#### Scenario: Le lien en développement
- **WHEN** l'adresse publique des livres est une adresse IP (`http://127.0.0.1:…`, le développement)
- **THEN** la carte arrive quand même (elle ne dépend pas d'un lien reconnu) ; un lien collé à la main y reste du texte

#### Scenario: Le QR code
- **WHEN** Hugo scanne le QR code affiché à côté de l'adresse
- **THEN** son téléphone ouvre le livre de Léa

### Requirement: Télécharger et copier le QR code
Le bloc « Partager » de l'atelier SHALL avoir, après « Copier le lien », « Ouvrir » et « Envoyer le lien dans le
chat », un bouton **« Télécharger le QR code »** qui propose **PNG**, **JPG** et **SVG** (round r9, décision 118). Le
fichier MUST porter exactement le code affiché (mêmes modules, même niveau de correction), avec sa marge de quatre
modules, noir sur blanc : le PNG et le JPG à **1024 px de côté au moins**, chaque module un nombre entier de pixels (net à
l'impression), le JPG sur fond blanc ; le SVG sans perte (un tracé, aucune image incluse). Son nom MUST venir du nom du
livre. Un **clic droit** sur le code (et la touche Menu ou Maj+F10 sur le code qui a le focus, un appui long au doigt)
MUST ouvrir le menu du jeu (`ContextMenu` de `design/`), jamais celui du navigateur : **« Copier l'image »** (le code en
PNG dans le presse-papiers) puis les trois téléchargements. La copie MUST être dite (« QR code copié ») et un refus du
navigateur dit clairement, avec le téléchargement proposé à la place.

#### Scenario: Télécharger en SVG
- **WHEN** Léa appuie sur « Télécharger le QR code » puis « SVG »
- **THEN** le navigateur enregistre un fichier `.svg` nommé d'après son livre, dont les modules sont ceux du code affiché

#### Scenario: Copier par le clic droit
- **WHEN** Léa fait un clic droit sur le QR code puis choisit « Copier l'image »
- **THEN** le presse-papiers reçoit le code en PNG et le panneau dit « QR code copié » ; le menu du navigateur ne s'est
  pas ouvert

#### Scenario: Le navigateur refuse la copie
- **WHEN** le navigateur ne sait pas copier une image ou la refuse
- **THEN** le panneau le dit et propose de télécharger le code plutôt ; rien d'autre ne change

#### Scenario: Au clavier
- **WHEN** Léa met le focus sur le QR code et appuie sur Maj+F10
- **THEN** le même menu s'ouvre sous le code ; Échap le ferme et rend le focus au code

### Requirement: Aperçu de lien par Open Graph
La page d'un livre publié SHALL porter `og:title` (le titre), `og:description`, `og:type` `book`, `og:url`,
`book:author` (le nom d'auteur du livre) et `og:image`, une adresse **absolue** vers une image 1200 × 630 que le
serveur MUST tirer de la couverture (`/<nom>/og.jpg?v=<jeton>` ; d'une reliure souple, sa page de couverture). Round r7
(décision 107) : la page MUST aussi porter `og:site_name` « Ma Petite Histoire » (jamais Slopesque, quelle que soit la
langue), `og:locale` (`fr_FR` / `en_US`), `og:image:type` `image/jpeg`, `og:image:alt` et `twitter:image:alt`
(« Couverture de « *titre* » » / « Cover of “*title*” »), `theme-color` (le fond uni du livre, sinon le bleu nuit),
`twitter:label1` « Auteur » / `twitter:data1` l'auteur et `twitter:label2` « Pages » / `twitter:data2` le nombre de pages
(« Author » / « Pages » en anglais), et l'icône neutre du livre (`rel="icon"` et `rel="apple-touch-icon"`). Le jeton
`v` MUST changer à chaque version publiée (la route ignore la requête) ; `og.jpg` MUST peser **au plus ~550 Ko**
(réencodé plus bas sinon). Collé dans le chat, le lien MUST ainsi donner un aperçu avec la
couverture, sans code de plus dans le chat. Les tests du serveur MUST vérifier ces balises et `og.jpg` (1200 × 630,
`image/jpeg`) sur la page servie ; l'aperçu du chat lui-même MUST être vérifié à la main en production, à la recette :
en développement, la récupération sûre refuse les adresses de bouclage.
Spec : F-136, F-007, T-187, T-174, T-197.

#### Scenario: Les balises vérifiées par les tests
- **WHEN** le test du serveur publie « La forêt bleue » sous `la-foret-bleue` et lit sa page
- **THEN** `og:title` vaut « La forêt bleue », `og:image` est l'adresse absolue de `/la-foret-bleue/og.jpg?v=…`, cette
  image fait 1200 × 630 en `image/jpeg` et pèse au plus ~550 Ko, et `og:site_name` vaut « Ma Petite Histoire »

#### Scenario: Republié, une autre image
- **WHEN** Léa republie « La forêt bleue » avec une nouvelle couverture
- **THEN** `og:image` porte un autre jeton `v`, et l'image servie est la nouvelle couverture

#### Scenario: Une couverture très détaillée
- **WHEN** l'image d'aperçu d'une couverture dépasserait 550 Ko à la qualité habituelle
- **THEN** le serveur la réencode plus bas jusqu'à passer sous ~550 Ko, toujours en 1200 × 630

#### Scenario: Le lien dans le chat
- **WHEN** Léa envoie dans le chat le lien de son livre publié
- **THEN** l'aperçu du lien montre la couverture et le titre du livre

### Requirement: Le nom d'auteur du livre
Le livre publié SHALL porter le **nom d'auteur du livre** (réglé dans les paramètres de l'application) : dans la page,
le lecteur et `book:author`. Ni le pseudo, ni l'identifiant du compte, ni le salon MUST NOT apparaître dans la page, ses
fichiers ou ses en-têtes.
Spec : F-145h.

#### Scenario: Un pseudo caché
- **WHEN** Léa, de pseudo « LéaDu75 », publie un livre signé « Tata Léa »
- **THEN** la page dit « Tata Léa » et ne contient nulle part « LéaDu75 »

### Requirement: Service par le domaine des livres
Les livres SHALL être servis par **le même serveur Nest, sur le même port**, aiguillés par l'en-tête `Host` comparé à
l'hôte de `BOOKS_PUBLIC_URL`. Sur l'hôte des livres, seules les routes des livres MUST répondre (l'API, `/media/`,
`/embed/` et le WebSocket : 404) ; sur l'hôte de l'API, les routes des livres MUST répondre 404 : un livre n'est jamais
servi sur l'origine de l'API. Les routes de publication (ticket, envoi, liste, retrait) MUST vivre sur l'origine de
l'API seulement.
Spec : T-187, T-184.

#### Scenario: L'API cachée sur l'hôte des livres
- **WHEN** quelqu'un demande `/api/health` sur `<domaine des livres>`
- **THEN** la réponse est 404

#### Scenario: Le livre absent de l'hôte de l'API
- **WHEN** quelqu'un demande `/pipo-le-petit-nuage/` sur l'origine de l'API
- **THEN** la réponse est 404

### Requirement: Chemins du domaine des livres
L'hôte des livres SHALL servir : `/`, le **livre de présentation** de Ma Petite Histoire (« Le livre de présentation de
l'hôte des livres » ; round r3, R3-12 : il remplace la petite page « les livres se partagent par lien »), **sans aucune
liste** de livres ; `/<nom>` redirigé (301) vers
`/<nom>/` ; `/<nom>/`, la page assemblée (`no-cache`) ; `/<nom>/manifest.json` (`no-cache`) ; `/<nom>/f/<empreinte>.webp`
et `.mp3` (cache d'un an, immuable) ; `/<nom>/og.jpg` (1 jour) ; `/<nom>/cover.webp`, la couverture réduite de la carte du chat (1 jour, 404 hors
ligne ; round r8) ; `/_/` les fichiers du lecteur du serveur (immuables) ;
`/robots.txt` (les robots d'aperçu seuls, voir Lecture seule, par lien, jamais indexé) ; `/favicon.ico` et l'icône
neutre sous `/_/`. Les ancres `#page-7` MUST ouvrir le livre à la page dite. Les lectures de la page et du
manifeste MUST être limitées à 120 par minute et par adresse IP (au-delà : 429) ; les textures et les sons, en cache
immuable, ne le sont pas.
Spec : T-187, T-191, T-196, F-163, T-190, R-15, F-164e.

#### Scenario: Sans la barre finale
- **WHEN** Hugo ouvre `<domaine des livres>/pipo-le-petit-nuage`
- **THEN** il est redirigé vers `<domaine des livres>/pipo-le-petit-nuage/` et lit le livre

#### Scenario: Une page précise
- **WHEN** Hugo ouvre `<domaine des livres>/pipo-le-petit-nuage/#page-7`
- **THEN** le livre s'ouvre sur la planche de la page 7

### Requirement: Le livre de présentation de l'hôte des livres
`GET /` sur l'hôte des livres SHALL ouvrir un **livre de présentation** de Ma Petite Histoire, lu dans le **même lecteur
3D** que les livres publiés (la page assemblée par le serveur, son lecteur `/_/`, un manifeste) : un petit album pour
enfants, en français, qui dit simplement le concept et ce que l'outil permet (dessiner des pages en calques, écrire en
texte riche, poser des ambiances et des bruitages, tourner les pages d'un vrai livre en 3D, terminer en fichier
autonome, EPUB ou PDF à imprimer, publier 30 jours et partager par un lien, relié ou souple) et **ne nomme jamais
Slopesque** (round r3, R3-12 ; son texte : `.ai-docs/apps-011/work/round-r3/livre-presentation.md`). Il MUST être fait
avec les outils de l'application, **livré avec le serveur** (sa source — un script qui dessine ses pages et écrit son
projet `.mph` — et ses fichiers servis dans le dépôt, ceux-ci sous `_/home/`), sans fin, dans aucune table, d'aucun
compte, sous un chemin que les règles du nom refusent ; ce **script** MUST le régénérer depuis sa source par le chemin
de la publication (l'application elle-même : l'atelier, puis « Terminer › Archive site web »), et un test MUST vérifier
que ses fichiers répondent à son manifeste. Il MUST tenir un **budget de poids** (2 Mo pour tous ses fichiers), vérifié
par un test, et porter les en-têtes des livres publiés (CSP stricte, `noindex`, aucun cookie). Sans lui (dossier absent
ou abîmé), `/` MUST répondre une petite page qui ne nomme pas Slopesque (« Ma Petite Histoire », « Les livres se
partagent par lien. Chaque livre reste en ligne 30 jours. ») et le serveur l'écrire dans son journal.
Spec : F-164e, T-187.

#### Scenario: Taper l'adresse seule
- **WHEN** Hugo tape l'adresse du domaine des livres, sans nom
- **THEN** un livre arrive en tournant : « Ma Petite Histoire », qu'il ouvre et feuillette ; nulle part la page de
  téléchargement de Slopesque

#### Scenario: Régénérer le livre de présentation
- **WHEN** le développeur change une page de la source et lance le script
- **THEN** les fichiers servis sont refaits, le test des empreintes passe et le budget de poids est vérifié

### Requirement: Aucune marque de Slopesque sur l'hôte des livres
L'hôte des livres SHALL ne rien servir qui nomme Slopesque ou y renvoie : l'accueil, les pages 404 et 503, le chrome
du lecteur (titres, aides, liens, icône), le `<title>`, les balises méta et Open Graph, l'image d'aperçu, `robots.txt`,
les fichiers du lecteur (`/_/`, commentaires et bannières compris) et les **en-têtes** (round r3, R3-12). Un test du
serveur MUST parcourir toutes les routes de l'hôte des livres (l'accueil et ses fichiers, un livre publié, son
manifeste, `og.jpg`, une adresse inconnue, le 503, `robots.txt`, `/_/`, `/favicon.ico` et l'icône) et vérifier qu'aucun corps texte ni aucun
en-tête ne contient « slopesque », sans casse.
Spec : F-164f, T-187.

#### Scenario: Une adresse inconnue
- **WHEN** Hugo ouvre `<domaine des livres>/n-existe-pas/`
- **THEN** la page 404 dit « Ce livre n'est plus en ligne. Les livres publiés restent 30 jours. » et ne nomme pas
  Slopesque, ni dans la page ni dans ses en-têtes

### Requirement: Toute adresse publique d'un livre sur le domaine des livres
Toute adresse publique d'un livre SHALL être bâtie **par le serveur** sur l'origine de `BOOKS_PUBLIC_URL`, jamais sur
celle de `PUBLIC_URL` : le lien rendu après la publication et par `book:list`, « Copier », « Ouvrir », le QR code, le
lien envoyé dans le chat, `og:url`, `og:image` et les liens du lecteur publié (relatifs, comme `#page-7`). Le panneau
MUST prendre ces adresses du serveur (`hello.books`, les réponses `book:*`) et MUST NOT en bâtir depuis `PUBLIC_URL` ni
l'origine du socket ; seules les routes de publication (ticket, envoi, liste, retrait) restent sur l'origine de l'API.
Les tests MUST le vérifier avec deux origines (round r3, R3-11).
Spec : T-188b, T-188, F-145g, F-136.

#### Scenario: Deux origines
- **WHEN** le serveur des tests, `PUBLIC_URL` sur `localhost` et `BOOKS_PUBLIC_URL` sur `127.0.0.1`, publie un livre
- **THEN** le lien rendu, `og:url` et `og:image` sont sur `127.0.0.1` ; aucune réponse qui parle du livre ne contient
  l'origine de `PUBLIC_URL`

#### Scenario: Copier le lien
- **WHEN** Léa clique « Copier » après la publication
- **THEN** le presse-papiers contient `<domaine des livres>/<nom>/`, l'adresse donnée par le serveur

### Requirement: Livre qui n'est plus en ligne
Un nom inconnu, un livre retiré ou un livre **expiré**, même avant le ménage horaire, SHALL répondre une page 404 en
français : « Ce livre n'est plus en ligne. Les livres publiés restent 30 jours. » ; tout autre chemin inconnu de l'hôte
des livres (un fichier absent d'un livre en ligne, compris) MUST répondre la même page. Quand le stockage des livres est
injoignable, la page d'un livre MUST répondre 503 avec « Livre momentanément indisponible. Réessaie plus tard. », le
reste du serveur continuant.
Spec : F-164b, T-186, T-197.

#### Scenario: Le lendemain de la fin
- **WHEN** Hugo ouvre le lien d'un livre arrivé à sa fin hier soir
- **THEN** la page dit « Ce livre n'est plus en ligne. Les livres publiés restent 30 jours. » avec le statut 404

#### Scenario: Stockage en panne
- **WHEN** RustFS ne répond plus et que Hugo ouvre un livre en ligne
- **THEN** la page répond 503 avec son message ; le chat de Slopesque fonctionne

### Requirement: Lecture seule, par lien, jamais indexé
Le livre publié SHALL être en **lecture seule** (aucune fonction d'édition) et public **par lien** : aucune page ne
MUST lister les livres, et chaque réponse de l'hôte des livres MUST porter `X-Robots-Tag: noindex, nofollow`.
`/robots.txt` MUST autoriser **seulement les robots d'aperçu de lien** (X `Twitterbot`, Facebook / Messenger
`facebookexternalhit`, LinkedIn `LinkedInBot`, Discord `Discordbot`, Telegram `TelegramBot`, Slack
`Slackbot-LinkExpanding` : leurs jetons documentés) et refuser tout autre robot (`User-agent: *` / `Disallow: /`), les
moteurs de recherche compris (round r7, décision 106, Q10-02 A). Le nom
pouvant se deviner, la publication MUST le dire (« Qui connaît l'adresse peut lire le livre. »). Le lecteur publié
n'envoie rien au serveur ; un livre se retire sur demande par l'admin (`books:delete`).
Spec : F-164, F-164d, T-190, R-14.

#### Scenario: Un moteur de recherche
- **WHEN** un robot d'indexation (`Googlebot`, `Bingbot`) lit `/robots.txt` puis une page de livre
- **THEN** `/robots.txt` le refuse (`User-agent: *` / `Disallow: /`) et la page porte `X-Robots-Tag: noindex, nofollow`

#### Scenario: Un robot d'aperçu
- **WHEN** le robot de Discord (`Discordbot`) lit `/robots.txt` pour un lien partagé
- **THEN** son groupe lui permet de lire le livre, et la page porte toujours `X-Robots-Tag: noindex, nofollow`

### Requirement: En-têtes stricts, jamais de cookie
Chaque réponse de l'hôte des livres MUST porter une CSP stricte (`default-src 'none'`, scripts, styles, polices et
connexions seulement de `'self'`, images et sons de `'self'`, `data:` et `blob:`, `base-uri 'none'`, `form-action
'none'`, `frame-ancestors 'none'`, sans `unsafe-inline`), `X-Content-Type-Options: nosniff`, `Referrer-Policy:
no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin` (`cross-origin`
pour `og.jpg`, lu par les aperçus de lien), une `Permissions-Policy` restrictive, et HSTS en https. Le serveur MUST NOT
**poser de cookie**, ni sur l'hôte des livres ni sur celui de l'API, ni avec un `Domain=` de domaine parent :
le domaine des livres peut être un sous-domaine voisin de Slopesque ou, comme en production depuis le round r3, un
domaine à lui.
Spec : T-187, T-199.

#### Scenario: Aucune réponse avec un cookie
- **WHEN** les tests parcourent toutes les routes de l'API et de l'hôte des livres
- **THEN** aucune réponse ne porte `Set-Cookie`

#### Scenario: Le livre dans un cadre
- **WHEN** une page d'un autre site tente d'afficher un livre publié dans un cadre
- **THEN** le navigateur refuse, par `frame-ancestors 'none'`

### Requirement: La publication annoncée par le serveur
Le message `hello` SHALL porter un champ **requis et nullable** `books` :
`{ origin, lifetimeDays, maxBytes, bookLimit }` (l'origine des livres, leur durée en jours, le poids d'un livre en
octets, les livres en ligne par compte) quand la publication est activée, `null` quand `BOOKS_PUBLIC_URL` manque. Le
panneau MUST en tirer le domaine affiché, la durée, la limite de poids et le quota, sans aucune valeur écrite dans le
code de l'extension.
Spec : T-188, F-145d.

#### Scenario: Publication désactivée
- **WHEN** le serveur tourne sans `BOOKS_PUBLIC_URL`
- **THEN** `hello.books` vaut `null` et « Publier en ligne » dit pourquoi

#### Scenario: Durée réglée
- **WHEN** le serveur tourne avec `BOOKS_TTL_DAYS=14`
- **THEN** la sortie dit « En ligne jusqu'au … (encore 14 j) » après la publication

### Requirement: Stockage des livres publiés
Les fichiers d'un livre SHALL vivre dans le compartiment RustFS des livres (`S3_BUCKET_BOOKS`), sous le préfixe de son
identifiant interne, adressés par empreinte **dans** le livre ; un fichier MUST NOT être partagé entre deux livres :
supprimer un livre supprime son préfixe. La base MUST garder une ligne par livre en ligne (nom unique, propriétaire,
titre, langue, poids, nombre de fichiers et de pages, dates de publication et de fin) et la liste de ses fichiers ;
supprimer un compte MUST supprimer ses livres. Le poids des livres MUST compter dans la place du serveur
(`STORAGE_QUOTA_GB`) : à 98 %, une nouvelle publication est refusée, la lecture des livres en ligne continue.
Spec : T-185, D-16, R-15.

#### Scenario: Place presque pleine
- **WHEN** Postgres, les images et les livres occupent 49,2 Go sur 50
- **THEN** Léa lit « Le serveur est plein pour le moment. Tu peux toujours télécharger ton livre. » et Hugo lit toujours les livres en ligne

### Requirement: État du service des livres
`GET /api/health` SHALL dire `services.books` : `off` sans `BOOKS_PUBLIC_URL`, `down` quand le compartiment des livres
est injoignable, `ok` sinon. `pnpm doctor` et `services:check` MUST avoir une ligne « Livres publiés : configuré » ou
« Livres publiés : non configuré : publication désactivée ».
Spec : T-189, R-06.

#### Scenario: Serveur sans domaine des livres
- **WHEN** l'admin lance `services:check` sur un serveur sans `BOOKS_PUBLIC_URL`
- **THEN** la ligne dit « Livres publiés : non configuré : publication désactivée » et `/api/health` donne `books: "off"`

### Requirement: La publication prouvée de bout en bout
Les tests SHALL prouver la publication sans DNS ni Caddy : le serveur des tests tourne avec `PUBLIC_URL` sur
`localhost` et `BOOKS_PUBLIC_URL` sur `http://127.0.0.1:<port>`, deux origines sur le même serveur, et son propre
compartiment des livres. La suite e2e `book` MUST publier un petit livre sous un nom choisi, l'ouvrir dans un onglet
**sans** l'extension (le livre 3D rend sa couverture, une page tourne), puis le retirer et lire la page 404 ; elle MUST
tourner aussi contre la pile de production locale (`E2E_STACK=1`).
Spec : T-197, T-198, T-188.

#### Scenario: Publier puis retirer
- **WHEN** la suite `book` publie « essai-e2e » puis le retire
- **THEN** `http://127.0.0.1:<port>/essai-e2e/` montre d'abord le livre, puis « Ce livre n'est plus en ligne. »
