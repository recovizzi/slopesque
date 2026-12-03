## ADDED Requirements

### Requirement: Ce que tient le lecteur
Le panneau SHALL dire à l'extension, à chaque changement, ce que tient le lecteur du son : **en lecture** (une source
joue et fait du son au niveau de sa page), **présent** (seulement des sources en pause, finies, ou qui jouent sans son),
ou **vide** (aucune source). Toute source compte : celles des sites du Navigateur aujourd'hui, celles des applications
et des activités demain. Couper le son de Slopesque (le haut-parleur, la touche M, la commande « Couper le son de
Slopesque ») MUST NOT changer cet état : la source joue toujours. Pour arrêter vraiment, on ferme la source (le
Navigateur), puis le panneau ; la pause seule laisse le panneau caché 10 minutes (« Panneau gardé par le son »).

#### Scenario: Son coupé
- **WHEN** la vidéo joue, Léa coupe le son de Slopesque puis ferme le panneau
- **THEN** le panneau est caché sans limite : la vidéo joue toujours

#### Scenario: Vidéo muette par son site
- **WHEN** seule une vidéo muette par son site joue, et Léa ferme le panneau
- **THEN** le panneau est caché 10 minutes, puis déchargé

#### Scenario: Le Navigateur fermé
- **WHEN** Léa ferme le Navigateur, dont la vidéo jouait
- **THEN** le lecteur est vide : fermer le panneau le décharge aussitôt
