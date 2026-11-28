## Why

Dans la liste des joueurs, l'infobulle de l'icône d'absence compte toujours en minutes : « Absence : 4320 min » après
trois jours. L'utilisateur demande (2026-11-25, décisions du 2026-11-28) une durée lisible, arrondie, et de vérifier
qu'un pseudo long (20 caractères au plus, côté serveur) ne cache jamais l'icône.

## What Changes

- La durée d'absence s'écrit arrondie vers le bas, dans une seule unité : minutes, heures, jours, semaines, mois,
  années (règle pure `apps/web/src/lib/away.ts`, testée).
- Elle reste **au survol de l'icône seulement** : rien de plus à côté du nom.
- Dans `PlayerName`, seul le nom est coupé par « … » ; ses marques (absence, « (toi) », couronne, robot) gardent leur
  place après lui. Le protocole (`packages/shared`) ne change pas.

## Impact

- Spec `game-session` : une exigence ajoutée (durée d'absence, pseudo long).
- Code : `lib/away.ts`, `design/game/Presence.tsx`, `PlayerName.tsx`, `player-name.css`, tests unitaires et e2e.
- Hors périmètre : le message serveur de `/hote` (« n'était plus là depuis N min ») garde ses minutes.
