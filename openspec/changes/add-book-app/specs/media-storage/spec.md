## ADDED Requirements

### Requirement: Compartiment des livres publiés
Le serveur SHALL ranger les fichiers des livres publiés (textures WebP, sons MP3, manifestes, images d'aperçu) dans un
**compartiment à part**, `S3_BUCKET_BOOKS`, créé au démarrage comme les autres. Ces fichiers MUST NOT passer par
le magasin des images (`/media/…`, ses usages, sa déduplication entre salons) ni être servis sur l'origine de l'API :
seulement sur `<domaine des livres>`. Leur poids MUST compter dans la place occupée du serveur, avec celui des
images : les alertes à 90 % et les refus à 98 % les voient.
Spec : T-185, T-187.

#### Scenario: Pas de livre par /media
- **WHEN** quelqu'un demande `/media/<empreinte d'une texture d'un livre>` sur l'origine de l'API
- **THEN** la réponse est 404 : la texture n'est servie que par `<domaine des livres>/<nom>/f/…`

#### Scenario: La place comptée
- **WHEN** les images occupent 44 Go et les livres publiés 1 Go, sur 50 Go réservés
- **THEN** le serveur compte 45 Go occupés (plus Postgres) pour ses alertes et ses refus
