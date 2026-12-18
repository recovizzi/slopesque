## ADDED Requirements

### Requirement: Les livres vivent dans l'extension
Les livres SHALL être gardés **sur l'appareil, dans l'extension** : leurs fichiers dans l'OPFS (le système de fichiers
privé de l'origine), sous `book/<portée>/projects/<id>/` — `book.json` (le squelette : ordre et noms des pages,
réglages, sons ; sans le contenu des pages), `pages/<id>.json` (**une page par fichier**), `assets/<empreinte>.<ext>`
(images, sons, polices, images des calques texte riche ; jamais réécrits), `thumbs/` (miniatures de 256 px),
`render-cache/` (régénérable) et `versions/<id>/` (une version par dossier) — et un **index** dans IndexedDB (un résumé
par livre : titre, auteur, format, page en cours, nombre de pages, poids, date de sauvegarde, miniature, état de
publication), reconstructible en relisant les `book.json`. Enregistrer une page MUST n'écrire que son fichier, puis
`book.json` en dernier ; chaque écriture d'un fichier MUST être atomique. Aucun livre n'est jamais gardé sur le serveur
(seuls les livres publiés y vont).
Spec : D-10, T-134, T-130, F-049, F-125, T-139.

#### Scenario: Modifier une page d'un gros livre
- **WHEN** Léa ajoute un trait sur la page 40 d'un livre de 80 pages
- **THEN** seuls `pages/<id de la page 40>.json`, puis `book.json`, sont réécrits

#### Scenario: Index perdu
- **WHEN** l'index IndexedDB d'un appareil est effacé mais l'OPFS est intact
- **THEN** l'accueil reconstruit la liste en relisant les `book.json` ; aucun livre n'est perdu

### Requirement: Livres par serveur et par compte
Les livres et les paramètres de l'application SHALL être rangés **par serveur et par compte** (la portée des applications,
comme Dessin) : en changeant de compte, on ne voit plus les livres de l'autre. Un livre écrit dans le panneau sur un site
MUST se relire sur tous les autres sites (aucun cloisonnement par site).
Spec : F-128, F-023, T-134.

#### Scenario: Changer de compte
- **WHEN** Léa se connecte avec un autre code utilisateur sur le même navigateur
- **THEN** l'accueil ne montre pas les livres du premier compte ; revenue au premier compte, elle les retrouve

#### Scenario: Un autre site
- **WHEN** Léa écrit un livre dans le panneau sur un site, puis ouvre le panneau sur un autre site
- **THEN** le livre est là, à jour

### Requirement: Ni limite de nombre ni de durée
Les livres de l'appareil SHALL n'avoir **ni limite de nombre ni de durée** (les règles du Dessin — 10 projets, 30 jours
— ne s'appliquent pas) : l'extension demande `unlimitedStorage`, qui lève le quota et exempte de l'éviction. Le poids de
chaque livre et le total MUST être affichés. Seule la **désinstallation** de l'extension efface les livres ; la phrase
« Désinstaller l'extension efface tes livres : garde des sauvegardes .mph. » MUST le dire dans les Paramètres.
Spec : F-126, F-019, F-024, T-136.

#### Scenario: Le onzième livre
- **WHEN** Léa a déjà 10 livres et en crée un onzième
- **THEN** il est créé, sans message de limite

#### Scenario: Un livre pas ouvert depuis 60 jours
- **WHEN** Léa rouvre l'application après 60 jours sans toucher un livre
- **THEN** le livre est toujours là (le rappel de sauvegarde peut s'afficher)

### Requirement: Replis du stockage
Le stockage SHALL passer par une seule interface (`BookStore` : lister, créer, ouvrir, lire et écrire une page, écrire le
squelette, garder une image, versions, restaurer, dupliquer, supprimer, exporter et importer un `.mph`, poids) et trois
implémentations essayées avec le même jeu de tests : l'**OPFS** ; si elle manque, les mêmes chemins en clés d'**IndexedDB** ;
si IndexedDB manque aussi (navigation privée de Firefox), la **mémoire**, et l'application MUST le dire clairement :
« Tes livres ne seront pas gardés après la fermeture du panneau : télécharge le projet. »
Spec : T-135, T-138.

#### Scenario: Navigation privée de Firefox
- **WHEN** Léa ouvre l'application dans une fenêtre privée de Firefox
- **THEN** elle peut créer et éditer un livre, et une note dit qu'il ne sera pas gardé et propose de télécharger le projet

### Requirement: Un livre ouvert à deux endroits
Un livre SHALL n'être ouvert en écriture qu'à un endroit à la fois (un verrou par livre, pour toute l'origine de
l'extension) : ouvert dans un second panneau (une autre fenêtre), il MUST s'ouvrir **en lecture seule** avec « Ce livre
est ouvert ailleurs ». Quand le premier le ferme, le second peut le reprendre en écriture.
Spec : T-137.

#### Scenario: Deux fenêtres
- **WHEN** Léa a un livre ouvert dans le panneau d'une fenêtre et l'ouvre dans le panneau d'une autre fenêtre
- **THEN** le second panneau le montre en lecture seule avec « Ce livre est ouvert ailleurs » ; rien n'est écrasé

### Requirement: Images gardées une fois
Les images, sons et polices d'un livre SHALL être gardés **une fois**, par leur empreinte SHA-256, partagés par les
pages et par les versions. Une image importée MUST être normalisée dans le panneau par la chaîne du Dessin (format lu aux
premiers octets, orientation EXIF appliquée, côté long de 4096 px au plus, WebP 0,90). À l'ouverture d'un livre, les
fichiers que plus rien n'emploie (ni le livre, ni une version) MUST être supprimés. La suppression d'un livre MUST être
définitive (son dossier et son entrée d'index).
Spec : T-131, T-132, T-133b, F-124.

#### Scenario: La même image deux fois
- **WHEN** Léa met la même photo sur trois pages et enregistre deux versions
- **THEN** le livre ne garde qu'un fichier pour cette photo

#### Scenario: Une image retirée partout
- **WHEN** Léa retire une image de la seule page qui l'avait, supprime toutes les versions qui la gardaient, puis
  rouvre le livre
- **THEN** le fichier de l'image est supprimé et le poids du livre baisse

### Requirement: Le projet en un fichier .mph
Un livre SHALL pouvoir sortir de l'extension dans un fichier **`.mph`** : un zip qui contient `mph.json` (la version
du format et celle de l'extension), `book.json`, `pages/<id>.json`, `assets/` et `thumbs/`, **sans les versions**. Le
format est en **version 2** (son `book.json` porte la reliure, le choix du bruit de page `pageTurnSoundId` et les
alertes contrôlées). Seule sa **forme actuelle** se lit (« Les formes lues des fichiers ») : un `.mph` d'une version
plus ancienne, ou d'une forme de la version 2 d'avant sa forme actuelle, MUST être refusé comme un fichier invalide ;
un `.mph` plus récent que l'extension MUST être refusé avec le message qui le dit (« fait avec une version plus
récente »). Il MUST se télécharger depuis le menu d'une carte, la sortie « Projet à partager (.mph) » de Terminer, et la sauvegarde.
Importer un `.mph` (bouton « Nouveau livre ▾ » ou dépôt sur l'accueil) MUST créer un **nouveau** livre (nouvel
identifiant, publication remise à zéro : un ami qui l'importe publie sous sa propre adresse) après avoir validé chaque
fichier (schémas, empreintes, invariants) ; un fichier invalide MUST être refusé avec un message, sans rien créer.
Exporter puis importer un livre MUST rendre le même livre (pages, sons, polices, images).
Spec : F-017, F-144b, F-127, T-138, D-17.

#### Scenario: Partager le projet
- **WHEN** Léa télécharge « Pipo le petit nuage » en `.mph` et Hugo l'importe dans son application
- **THEN** Hugo a un nouveau livre identique, non publié, qu'il peut modifier et publier sous son propre nom d'adresse

#### Scenario: Un .mph d'une forme de développement
- **WHEN** Hugo importe un `.mph` de version 1, ou de version 2 dont le `book.json` n'a pas `pageTurnSoundId`
- **THEN** l'import est refusé (« Ce projet est abîmé : il ne s’ouvre pas. ») ; aucun livre n'est créé

#### Scenario: Un livre non relié partagé
- **WHEN** Léa télécharge un livre non relié à la finition « Papier » en `.mph` et Hugo l'importe
- **THEN** le livre de Hugo est non relié, à la finition « Papier »

#### Scenario: Un livre en dos carré collé partagé
- **WHEN** Léa télécharge un livre de 80 pages en dos carré collé, avec une image pour gardes, en `.mph`, et Hugo l'importe
- **THEN** le livre de Hugo est en dos carré collé, ses gardes et le texte de son dos identiques

#### Scenario: Le bruit de page partagé
- **WHEN** Léa télécharge en `.mph` un livre dont le bruit de page est son son « Porte », et Hugo l'importe
- **THEN** le livre de Hugo a le son « Porte » dans sa liste, choisi comme bruit de page

#### Scenario: Un fichier abîmé
- **WHEN** Hugo importe un `.mph` dont une page manque
- **THEN** l'import est refusé avec un message qui le dit ; aucun livre n'est créé

### Requirement: Sauvegardes .mph
Les sauvegardes SHALL survivre à la désinstallation de l'extension : à la main (« Télécharger le projet ») et, si Léa
l'active dans Paramètres › Stockage, **automatiques** dans `Téléchargements/Ma Petite Histoire/<slug>.mph` (le fichier
d'un livre remplacé à chaque fois, sans fenêtre d'enregistrement), à la fermeture d'un livre modifié et à chaque version
nommée. La permission « téléchargements » MUST être **facultative**, demandée au premier usage ; refusée, la sauvegarde
automatique reste coupée et le dit. Un **rappel** MUST apparaître sur un livre jamais sauvegardé hors de l'extension
depuis 30 jours ; les Paramètres montrent la date de la dernière sauvegarde de chaque livre et offrent **« Tout
sauvegarder maintenant (.mph) »** (un fichier par livre ; avec la sauvegarde automatique, il remplace les fichiers du
dossier). Une sauvegarde `.mph` MUST NOT marquer le livre modifié.
Spec : F-127, F-024, T-136.

#### Scenario: Activer la sauvegarde automatique
- **WHEN** Léa active « Sauvegarde automatique » et accepte la permission demandée
- **THEN** à la fermeture d'un livre modifié, `Téléchargements/Ma Petite Histoire/pipo-le-petit-nuage.mph` est écrit ou
  remplacé, sans fenêtre

#### Scenario: Permission refusée
- **WHEN** Léa refuse la permission « téléchargements »
- **THEN** l'interrupteur revient à coupé avec une phrase qui le dit ; « Télécharger le projet » reste possible

#### Scenario: Le rappel
- **WHEN** un livre modifié n'a pas été sauvegardé depuis 31 jours
- **THEN** sa carte et la bulle de l'application montrent le rappel de sauvegarde

### Requirement: Les formes lues des fichiers
Tant que Ma Petite Histoire n'est pas publiée, ses fichiers SHALL être lus dans leur **forme actuelle seulement**
(décision 90, Q9-01 B : « ne pas laisser d'artefact de compatibilité avec des versions de développement ») : le livre
(`book.json`, ses pages), le `.mph`, le manifeste d'un livre exporté ou publié, le préréglage du lecteur et sa surcharge,
le document du Dessin en version 3. Aucune montée ni valeur par défaut ne MUST compléter un fichier d'une forme
intermédiaire du développement : il est refusé par le chemin « invalide » de son lecteur (un livre qui ne s'ouvre pas,
un `.mph` refusé, un manifeste refusé par le serveur ou le lecteur). Les numéros de version restent ceux d'aujourd'hui
(livre 2, `.mph` 2, manifeste 2, préréglage 1, page 1, document du Dessin 3 ; les montées du Dessin depuis ses versions
publiées v1 et v2 restent). **Dès la première release**, la compatibilité entre les versions publiées MUST être
assurée : un fichier écrit par une version publiée se lit dans toute version suivante ; sa politique (durée, montées,
plage du lecteur du serveur) sera décidée avant la deuxième release qui change un format.
Spec : D-17, T-138, T-192.

#### Scenario: Un livre d'une forme de développement
- **WHEN** Léa ouvre un livre enregistré avant que son `book.json` ait `pageTurnSoundId`
- **THEN** l'atelier dit « Ce livre ne s’ouvre pas. » ; aucune valeur n'est inventée

#### Scenario: Un préréglage incomplet
- **WHEN** un manifeste arrive au serveur avec un préréglage sans le groupe `staples`
- **THEN** le serveur le refuse (« Manifeste invalide (preset.staples : …). ») ; rien n'est publié
