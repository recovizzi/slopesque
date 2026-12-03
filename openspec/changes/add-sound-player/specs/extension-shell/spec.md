## ADDED Requirements

### Requirement: Scripts du son des sites
Le service worker SHALL enregistrer, quand l'accès facultatif à tous les sites est donné (au démarrage s'il l'est
déjà, et à chaque fois qu'il l'est), à l'exécution (`scripting.registerContentScripts`) les deux scripts du son, dans
toutes les frames, au début du document, y compris les cadres `about:blank` d'un site ; il MUST les retirer quand
l'accès est repris. Ces scripts MUST ne rien faire hors d'une page de l'extension (`location.ancestorOrigins`) : la
navigation ordinaire n'est pas touchée. Le panneau et les scripts MUST se parler par la messagerie de l'extension
(`runtime.connect`), le panneau ne gardant que les cadres de son onglet et validant chaque message ; jamais par
`postMessage`.

#### Scenario: Accès donné
- **WHEN** Léa accorde l'accès à tous les sites
- **THEN** les scripts du son sont enregistrés ; les pages ouvertes ensuite dans le Navigateur ont leur son réglé

#### Scenario: Accès repris
- **WHEN** Léa retire l'accès à tous les sites
- **THEN** les scripts sont retirés

#### Scenario: Une page ordinaire
- **WHEN** Léa visite un site hors du panneau
- **THEN** les scripts sortent aussitôt, sans rien changer à la page

### Requirement: Permissions inchangées par le son
Le son MUST NOT ajouter de permission ni d'accès aux sites au manifeste, ni de `content_scripts` statique : les
avertissements à l'installation et à la mise à jour (Chrome Web Store, AMO) restent ceux d'aujourd'hui. Le cadre du
panneau SHALL déléguer `autoplay` et `encrypted-media` (comme `fullscreen`) ; le manifeste SHALL déclarer la commande
« Couper le son de Slopesque » sans touche par défaut ; Firefox SHALL demander la version **148** au minimum.

#### Scenario: Mise à jour
- **WHEN** l'extension passe à la version qui porte le son
- **THEN** le navigateur ne demande aucune nouvelle permission

#### Scenario: Reprendre une vidéo partie seule
- **WHEN** une vidéo a démarré seule dans le Navigateur et Léa la reprend depuis le lecteur
- **THEN** elle reprend (le panneau délègue `autoplay`)

#### Scenario: Un contenu protégé dans le panneau
- **WHEN** un site du Navigateur demande l'accès à un système de clés (Widevine)
- **THEN** la politique des cadres ne le refuse pas (le panneau délègue `encrypted-media`), sans nouvelle permission
