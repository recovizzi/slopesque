## 1. Spécification

- [x] 1.1 [spec] `personal-apps` (registre, bulles, lanceur, modes, confirmations, API, étroit) et
      `panel-persistence` ; décisions dans `design.md`

## 2. Le mode

- [x] 2.1 [web] `lib/app-memory.ts` (ouvertes, mémoire par application, effacement) et ses tests
- [x] 2.2 [web] `features/apps/` : registre, `model.ts` (ouvrir, afficher, fermer, la règle des 5) et
      `room-info.ts` (l'activité du salon, son point) testés ; le store ; l'API (`useAppMemory`, `useAppDot`)
- [x] 2.3 [web] Les bulles de l'en-tête (Salon, Applis, ouvertes, ✕, points, défilement, FLIP), le lanceur, la scène
      des applications (chargement à la demande), les confirmations ; `PollApp` (attente)
- [x] 2.4 [web] La coque : la scène, le volet, les non-lus, les classes ; l'étroit (marque, clé) ; tests de composant

## 3. Vérification

- [x] 3.1 [e2e] `run/apps.mjs` : lanceur, Sondage, chat dans le volet, Salon, réaffichage, 5 puis une 6e, ✕,
      rechargement, défilement à 360 px, point du Salon (une mention ; mon tour et un vote : tests de `room-info`) ; captures clair et sombre
- [x] 3.2 [check] `openspec validate add-personal-apps --strict`, `pnpm check`, `pnpm build` (morceaux séparés), la
      suite `run`

## 4. Commande /apps et fermeture après une semaine (2026-12-02)

- [x] 4.1 [spec] `/apps` (aussi dans `update-chat-commands`), fermeture après une semaine hors du premier plan,
  mémoire gardée tant que l'application est ouverte
- [x] 4.2 [web] `features/chat/commands/apps.ts` (nom tiré du registre) ; `seen` par application ouverte, `idle`,
  `sweep` (au chargement, puis toutes les 10 min) ; tests avec une horloge simulée
- [x] 4.3 [e2e] `run/apps.mjs` : `/apps menu` ouvre le lanceur, `/apps sondage` le Sondage
