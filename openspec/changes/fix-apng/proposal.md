## Why

Un **APNG** (PNG animé) envoyé au chat, en sticker ou en emoji perd son animation : le serveur le convertit en WebP
avec sharp, qui ne lit qu'une image d'un PNG (pas de `pages`). Constat de la recherche du Dessin (APPS-004,
`research/animation.md` § 6), tâche MEDIA-002 ; l'utilisateur, le 2026-12-05 : « je valide le fait de faire en
parallèle la correction du apng pour ne pas limiter ce format et permettre de l'avoir aussi en export de notre
animation. »

Au même moment (premiers tests du Dessin, 2026-12-05) : **télécharger un WebP animé depuis la visionneuse** du chat
(« WebP (tel quel) ») ne donne pas une animation.

## What Changes

- **Le serveur garde l'animation d'un APNG** : il le reconnaît à ses octets (un PNG avec un bloc `acTL`), en lit
  toutes les images, leurs durées, leurs dispositions et leurs mélanges, et le garde en **WebP animé** comme un GIF,
  dans les limites de l'usage (taille, poids visé, images, durée). Le serveur fait foi : aucune conversion confiée au
  panneau. Un APNG abîmé ou hors limites est refusé avec le message habituel ; un PNG ordinaire ne change pas.
- **La visionneuse télécharge l'animation** : « WebP (tel quel) » d'une image animée donne le fichier animé gardé
  (toutes ses images, leurs durées), jamais une image recalculée qui n'en garde qu'une.
- Le Dessin exporte aussi en APNG (change `add-draw-app`, « Télécharger ») : c'est un téléchargement, pas un envoi.

## Décisions de l'utilisateur

1. **2026-12-05** : corriger l'APNG **en parallèle** du Dessin, pour ne pas limiter ce format ; l'APNG aussi en
   **export** de l'animation du Dessin.
2. **2026-12-05** : le téléchargement d'un WebP animé depuis la visionneuse doit garder l'animation.

## Impact

- Specs : `media-storage` (l'APNG animé), `chat-activity` (le téléchargement de la visionneuse).
- `apps/server` : la lecture d'un APNG (voir `design.md`), le téléchargement `GET /media/:id/download?as=webp` ; tests
  avec un vrai APNG.
- `apps/web` : la visionneuse, si la cause est de son côté.
- Pas de changement du protocole.
