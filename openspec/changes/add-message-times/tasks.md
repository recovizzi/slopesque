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

## 4. Retouches (2026-11-28)

- [x] 4.1 [spec] Le chat reste en bas quand une ligne grandit (`define-game-concept`, `chat-activity`, « Défilement et
      chargement du chat » : bogue antérieur, vu sur l'écran e2e `02b`) ; l'infobulle de l'heure, au clavier aussi
- [x] 4.2 [web] `useChatScroll` : chaque ligne observée (`ResizeObserver`), suivie seulement en bas ; test de composant
- [x] 4.3 [web] `Timestamp` : l'infobulle de la bibliothèque (`HoverTip`, `data-tip`) au survol et au focus, la même
      date pour le lecteur d'écran (`aria-describedby`), `<time datetime>` gardé ; section du kit, tests
- [x] 4.4 [e2e] `run` : une réaction sur le dernier message, le chat reste en bas ; l'heure lue dans l'infobulle

## 5. Modification d'un message (`add-message-edit`, 2026-11-29)

- [x] 5.1 [spec] « Heure des messages » : l'heure reste celle de l'envoi ; la marque « (modifié à 14:35) », même
      écriture et même infobulle (faite dans `add-message-edit`)
