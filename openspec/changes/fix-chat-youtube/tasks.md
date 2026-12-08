## 1. Recherche et spécification

- [x] 1.1 [e2e] Maquettes (au commit `0508ae0`) `tests/e2e/spike/youtube-embed.mjs` (la cause : aucun `Referer` depuis une page
      d'extension ; DNR, page intermédiaire, `origin`) et `youtube-wrapper.mjs` (API IFrame dans une page web, un clic,
      commandes, `moveBefore`)
- [x] 1.2 [spec] `chat-activity` (Aperçu des liens), `sound` (Lecteur YouTube du chat), `design.md`

## 2. Serveur et protocole

- [x] 2.1 [shared] `youtube-player.ts` : identifiant YouTube, chemin de la page du lecteur, messages (zod) et leurs tests ;
      `LinkPreview.youtube` au lieu d'`embed`
- [x] 2.2 [server] La page du lecteur `/embed/youtube/:id` et son script (en-têtes, CSP) ; l'aperçu
      donne l'identifiant, relu depuis le lien pour les aperçus gardés ; tests

## 3. Le lecteur du chat

- [x] 3.1 [web] Mémoire et hôte du lecteur (`features/chat/video/`) : un seul à la fois, parking et `moveBefore`,
      fermeture (autre vidéo, salon, message disparu, « Fermer la vidéo »)
- [x] 3.2 [web] La source de son « Chat · YouTube » (état, lecture, pause, volume général selon l'accès aux sites) ;
      tests
- [x] 3.3 [e2e] Étape de `run` : une vidéo du chat lue sans Erreur 153, sa source, pause et reprise depuis l'en-tête,
      le son gardé tiroir fermé, « Fermer la vidéo »

- [x] 3.4 [web] Retour de l'utilisateur (2026-12-04) : le lecteur se ferme seul après 10 minutes sans lecture
      (`IDLE_CLOSE_MS`, `source.ts`) ; test

## 4. Vérification

- [x] 4.1 `pnpm check`, `pnpm build`, suites `run` et `polls`
- [ ] 4.2 [manuel] Un vrai Chrome sans compte Google : lecture au premier clic, tiroir fermé puis rouvert (la vidéo
      revient sans recharger), pause et volume depuis l'en-tête, avec et sans l'accès à tous les sites ; Firefox 148
