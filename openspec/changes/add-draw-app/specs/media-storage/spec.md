## ADDED Requirements

### Requirement: WebP animé assemblé dans le panneau
Le serveur SHALL accepter, comme tout WebP animé reçu, un **WebP animé assemblé dans le panneau** (des images WebP
fixes du navigateur réunies dans un conteneur animé, sans mélange ni disposition) : il MUST en garder toutes les images
et leurs durées, dans les limites de l'usage, pour `chat`, `sticker` et `emoji`. Aucun changement du protocole :
l'envoi passe par le ticket d'image habituel. Un test MUST le prouver avec le multiplexeur du Dessin.

#### Scenario: Une animation du Dessin
- **WHEN** le panneau envoie dans le chat un WebP animé de 24 images de 80 ms assemblé par Dessin
- **THEN** l'image du chat est animée, 24 images de 80 ms
