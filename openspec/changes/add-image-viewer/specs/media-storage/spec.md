## ADDED Requirements

### Requirement: Le GIF d'une longue animation
Chaque image d'un message MUST dire son nombre d'images (`MediaView.frames`, toujours envoyé, posé à la conversion :
1 pour une image fixe, plus pour une animation ; 0 quand elle n'est pas à nous — le GIF d'un fournisseur — ou plus
là). La conversion en GIF (`GET /media/<id>/download?as=gif`) MUST être réservée aux animations d'au plus **60
images** (`LIMITS.gifFrames`) : au-delà, le serveur MUST refuser (400) « Animation trop longue pour un GIF (<n>
images, 60 au plus) : télécharge-la en WebP. », et la visionneuse ne propose que le WebP. Une image gardée avant ce
champ est dite d'une image (fixe) ou de deux (animée) ; le serveur compte les images de la vraie au téléchargement.

#### Scenario: Un long mème
- **WHEN** la visionneuse demande `/media/<id>/download?as=gif` pour une animation de 150 images
- **THEN** le serveur répond 400 « Animation trop longue pour un GIF (150 images, 60 au plus) : télécharge-la en
  WebP. »

#### Scenario: Un mème court
- **WHEN** Léa envoie un GIF animé de 40 images
- **THEN** son message a `frames: 40` et la visionneuse propose « WebP (tel quel) » et « GIF »
