## ADDED Requirements

### Requirement: Les livres publiés gardés 30 jours
Un livre publié de Ma Petite Histoire MUST être gardé **30 jours** après sa dernière publication ou prolongation
(`BOOKS_TTL_DAYS`), puis supprimé sans sauvegarde : sa ligne en base, son manifeste, ses textures, ses sons et son image
d'aperçu. Republier ou « Prolonger » MUST remettre 30 jours à partir de ce moment ; rien d'autre MUST NOT prolonger un
livre (ni ses lectures, ni une modification du projet sur l'appareil). Un livre retiré par son auteur ou par l'admin MUST
être supprimé aussitôt ; celui d'un compte supprimé MUST cesser d'être servi aussitôt, ses fichiers partant au ménage
suivant. Les projets, eux, ne sont jamais sur le serveur : ils restent
sur l'appareil de l'auteur.
Spec : T-186, F-145b, F-125, F-149b.

#### Scenario: Un livre de 31 jours
- **WHEN** la purge horaire passe sur un livre publié il y a 31 jours et jamais prolongé
- **THEN** sa ligne et tous ses fichiers sont supprimés ; un livre prolongé il y a 29 jours reste

#### Scenario: Beaucoup lu, pas prolongé
- **WHEN** un livre a été lu cent fois hier mais publié il y a 30 jours et une heure
- **THEN** il n'est plus servi et part à la purge

### Requirement: Ménage des livres dans la purge horaire
La purge planifiée (chaque heure, au démarrage du serveur, et `purge:run`) MUST gagner une étape des livres : supprimer
les livres expirés et leurs fichiers, et **balayer les fichiers du compartiment des livres qu'aucun livre ne référence
depuis plus d'une heure** (`BOOKS_UPLOAD_KEEP_MS`, une heure par défaut, que seuls les tests changent ; envois
abandonnés, fichiers remplacés par une republication, livres d'un compte supprimé). Elle MUST écrire dans le journal du
serveur et dans la sortie de `purge:run` ce qu'elle a supprimé (« 2 livre(s) expiré(s) supprimé(s), 41 Mo libérés »),
rester idempotente et pouvoir reprendre après une interruption. Un envoi en cours depuis moins d'une heure MUST NOT
perdre ses fichiers.
Spec : T-186, T-185, T-195c.

#### Scenario: Envoi abandonné
- **WHEN** un envoi de livre a été abandonné il y a deux heures, avant son `commit`
- **THEN** la purge suivante supprime ses fichiers ; un envoi abandonné il y a 20 minutes garde les siens

#### Scenario: purge:run
- **WHEN** l'admin lance `purge:run` alors que deux livres ont expiré
- **THEN** la commande dit combien de livres et de méga-octets elle a supprimés
