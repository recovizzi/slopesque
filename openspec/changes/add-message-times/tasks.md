## 1. Spécification

- [x] 1.1 [spec] Exigences « Heure des messages » et « Séparateurs de période » (`chat-activity`)

## 2. Interface

- [x] 2.1 [web] Règles pures : groupes (5 minutes), périodes (jours du calendrier), heure et date complète
      (`lib/moments.ts`, `lib/chat-times.ts`), testées aux bornes
- [x] 2.2 [web] `Timestamp` et `Divider` dans `design/primitives/` (section du kit, tests)
- [x] 2.3 [web] Le chat : séparateurs entre les lignes, heure sous le dernier message d'un groupe, libellés suivis à
      minuit (`features/chat/messages/`)

## 3. Vérification

- [x] 3.1 [e2e] `run` : un groupe montre une seule heure ; un message d'un autre joueur commence un groupe ; le
      séparateur « Aujourd'hui »
- [x] 3.2 [e2e] Captures avant / après du chat (tiroir et plein écran, 360 px et largeur habituelle, clair et
      sombre) ; suites `run` et `polls` vertes
