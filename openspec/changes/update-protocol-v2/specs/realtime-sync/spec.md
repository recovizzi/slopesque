## MODIFIED Requirements

### Requirement: Une connexion par panneau
Le panneau MUST ouvrir **une** connexion WebSocket (Socket.IO, `wss://` en production) vers l'adresse du serveur
réglée dans l'onglet Extension, et s'authentifier par le **code utilisateur** dans le premier message (jamais dans
l'adresse). Le serveur MUST refuser la connexion avec une raison lisible : code retiré, trop d'essais, extension trop
ancienne ou d'une autre version du protocole. Un refus pour la version MUST porter les versions du serveur — la
sienne, celle de son protocole, la plus ancienne extension qu'il accepte, où télécharger la dernière. La compatibilité
MUST être vérifiée dans les deux sens (2026-11-30) : une extension plus ancienne que ce que le serveur accepte, ou d'un
protocole plus ancien, affiche « Mets l'extension à jour » ; une extension d'un protocole **plus récent** que le
serveur affiche « Le serveur n'est pas encore à jour » — la version du serveur, et qu'un admin doit le mettre à jour —,
sans lien de téléchargement, et MUST NOT s'y connecter ni réessayer seule (un essai à la demande seulement). Un refus
sans version de protocole vient du serveur 0.1.0 (protocole 1), le seul à ne pas l'envoyer. Le chat, les jeux, la
présence, les votes et le crédit MUST passer par cette connexion ; HTTP MUST servir seulement à envoyer une image,
chercher des GIF et vérifier la santé du serveur. Le projet MUST ne pas utiliser de SSE.

#### Scenario: Extension trop ancienne
- **WHEN** une extension en protocole 3 se connecte à un serveur en protocole 4
- **THEN** le panneau affiche « Mets l'extension à jour » au lieu du salon

#### Scenario: Serveur en retard
- **WHEN** une extension en protocole 3 se connecte à un serveur en protocole 2
- **THEN** le serveur la refuse en disant son protocole et sa version, et le panneau affiche « Le serveur n'est pas
  encore à jour » avec la version du serveur, sans lien de téléchargement, et ne se reconnecte pas seul

#### Scenario: L'extension 0.2.0 contre le serveur 0.1.0
- **WHEN** l'extension 0.2.0 (protocole 2) se connecte au serveur 0.1.0, dont le refus ne dit pas son protocole
- **THEN** le panneau affiche « Le serveur n'est pas encore à jour » (le serveur parle le protocole 1)
