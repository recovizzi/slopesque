## 1. Pastille du tiroir du chat (EXT-001.1)

- [x] 1.1 [web] Règle de comptage pure `lib/unread.ts` (messages de joueurs ≠ moi après le dernier vu, « 9+ », libellé, réglage), tests unitaires
- [x] 1.2 [web] Réglage des notifications sur l'appareil (`Device.notify`), onglet Extension (« Désactivées », « Uniquement les mentions », « Complètes »)
- [x] 1.3 [web] `useUnreadChat` : le dernier message vu, tenu tant que le chat se voit ; la pastille `Counter` rouge sur le bouton du tiroir, test de comportement
- [x] 1.4 [e2e] Étape `run/unread.mjs` : tiroir fermé, 2 messages de B → « 2 » ; ligne système et mon message non comptés ; rouvert → vide ; « Désactivées » → rien

## 2. La suite d'EXT-001 (en attente)

- [ ] 2.1 [extension] La bulle de l'icône, panneau fermé (service worker, `chrome.alarms`, route de comptage du serveur), sur la même règle
- [ ] 2.2 [web] La bulle bleue des mentions (après CHAT-001) et le réglage « Uniquement les mentions » en vrai
