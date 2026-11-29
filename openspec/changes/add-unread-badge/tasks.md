## 1. Pastille du tiroir du chat (EXT-001.1)

- [x] 1.1 [web] Règle de comptage pure `lib/unread.ts` (messages de joueurs ≠ moi après le dernier vu, « 9+ », libellé, réglage), tests unitaires
- [x] 1.2 [web] Réglage des notifications sur l'appareil (`Device.notify`), onglet Extension (« Désactivées », « Uniquement les mentions », « Complètes »)
- [x] 1.3 [web] `useUnreadChat` : le dernier message vu, tenu tant que le chat se voit ; la pastille `Counter` rouge sur le bouton du tiroir, test de comportement
- [x] 1.4 [e2e] Étape `run/unread.mjs` : tiroir fermé, 2 messages de B → « 2 » ; ligne système et mon message non comptés ; rouvert → vide ; « Désactivées » → rien
- [x] 1.5 [web] L'onglet Chat (décision du 2026-11-28) : « vu » = activité Chat, ou tiroir ouvert sur l'onglet Chat (`chatSeen`) ; le compte sur l'onglet Chat tiroir ouvert, sur le bouton tiroir fermé (`unreadPlaces`) ; un onglet compté lu « Chat, 2 nouveaux messages » (`Tabs`) ; tests unitaires et de composant
- [x] 1.6 [e2e] `run/unread.mjs` : tiroir ouvert sur Joueurs, 2 messages de B → l'onglet Chat « 2 », le bouton rien ; choisir Chat le vide ; activité Chat → aucune pastille

## 2. La suite d'EXT-001

- [x] 2.1 [extension] La bulle de l'icône, panneau fermé (service worker, `chrome.alarms`, route de comptage du serveur), sur la même règle
  - [x] 2.1.1 [shared] La règle dans `packages/shared/src/unread.ts` (compte, réglage et ton `unreadBadge`, « 9+ »), tests ; `lib/unread.ts` la réexporte
  - [x] 2.1.2 [server] `POST /api/unread` (code dans le corps, compte sans création, salon dont je suis membre, au plus 10, limites par adresse et par compte, réponse gardée 20 s), tests
  - [x] 2.1.3 [web] « Vu » de l'icône : `slp-seen` écrit par le panneau visible et entré dans son salon (`useIconSeen`), test
  - [x] 2.1.4 [extension] Alarme d'une minute, bulle native rouge, vidée par `slp-seen`, réglage lu aussitôt, permission `alarms`
  - [x] 2.1.5 [e2e] `run/icon-badge.mjs` : panneau fermé, 2 messages de B → « 2 » rouge ; rouvert → vide ; « Désactivées » → rien ; « Complètes » → « 1 »
- [ ] 2.2 [web] La bulle bleue des mentions (après CHAT-001) et le réglage « Uniquement les mentions » en vrai
