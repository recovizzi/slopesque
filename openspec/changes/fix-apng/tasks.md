## 1. Spécification

- [ ] 1.1 [spec] `media-storage` (PNG animé), `chat-activity` (télécharger une image animée de la visionneuse) ;
      l'approche et ses raisons dans `design.md`

## 2. Serveur

- [ ] 2.1 [server] Lire un APNG (blocs, composition, durées, limites) et le garder en WebP animé par usage ; un APNG
      abîmé refusé ; tests avec un vrai APNG (fixture)
- [ ] 2.2 [server] Le téléchargement « WebP (tel quel) » d'une image animée garde toutes ses images ; test

## 3. Panneau

- [ ] 3.1 [web] La visionneuse télécharge le WebP animé tel quel (si la cause est de son côté) ; l'aperçu d'un envoi
      compte un APNG comme une animation ; tests

## 4. Vérification

- [ ] 4.1 [check] `openspec validate fix-apng --strict`, `pnpm check`, `pnpm build`, e2e `run` et `draw`
