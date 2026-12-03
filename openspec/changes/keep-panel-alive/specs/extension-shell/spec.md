## ADDED Requirements

### Requirement: Note de musique sur l'icône
L'icône de l'extension d'un onglet SHALL porter, tant que le panneau de cet onglet est caché et gardé par le son
(« Panneau gardé par le son »), une **note de musique dans son coin haut gauche** : un disque d'encre portant une croche
blanche, détaché de l'icône par un fin liseré transparent, dessiné sur l'icône elle-même (16 et 32 px) ; son infobulle
MUST le dire (« Slopesque — le son continue, panneau caché »). La bulle des messages non lus garde son coin (en bas à
droite) et reste la bulle native. Montré de nouveau ou déchargé, l'icône et l'infobulle de l'onglet MUST redevenir
celles d'origine. La note, la messagerie entre le panneau, l'app et le service worker, et le panneau caché MUST NOT
ajouter de permission ni d'avertissement à l'installation ou à la mise à jour. Le délai raccourci des tests MUST NOT
exister dans la version publiée.

#### Scenario: La note
- **WHEN** Léa ferme le panneau pendant qu'une vidéo joue
- **THEN** l'icône de cet onglet porte une note en haut à gauche ; celle des autres onglets non

#### Scenario: La note part
- **WHEN** Léa rouvre le panneau, ou il est déchargé après 10 minutes en pause
- **THEN** l'icône redevient celle d'origine

#### Scenario: Mise à jour
- **WHEN** l'extension passe à la version qui garde le panneau
- **THEN** le navigateur ne demande aucune nouvelle permission
