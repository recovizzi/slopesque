## 1. Règle et texte

- [x] 1.1 [shared] `formatAway` déplacé de `apps/web/src/lib/away.ts` vers `packages/shared/src/away.ts`, avec son test
  (`lib/away.ts` le réexporte)
- [x] 1.2 [server] `RoomHost.ask` : rôle pris si l'hôte est absent depuis 5 min (ou parti), ligne « X a pris la place
  d'hôte du salon. » ; sinon refus `hostStays` (« L'hôte est là… », « L'hôte est absent depuis N min… »), sans vote
- [x] 1.3 [web] Infobulle d'absence de l'hôte et aide de `/hote` sans « vote »

## 2. Tests

- [x] 2.1 [server] Les trois cas (`test/core/host-credit.test.ts`), le refus à travers le vrai serveur
  (`test/votes.test.ts`)
- [x] 2.2 [e2e] `run/commands.mjs` : B tape /hote, A l'hôte est là → note à B seul, rien dans le chat ; A donne le rôle

## 3. Vérification

- [x] 3.1 `pnpm check` et la suite e2e `run`
