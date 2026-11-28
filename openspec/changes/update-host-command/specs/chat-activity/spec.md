## MODIFIED Requirements

### Requirement: Votes dans le chat
Un vote (lancé par /activity ou /kick ; /hote n'en lance plus, voir « Rôle d'hôte » dans game-session) MUST
s'afficher dans le chat comme une carte : qui le lance et ce qu'il propose, le **temps restant** (2 min), une barre et
le compte (oui, non, votes nécessaires), un bouton **vert Oui** et un bouton **rouge Non**. Celui qui le lance MUST
voter oui d'office ; chacun MUST pouvoir changer d'avis jusqu'à la fin. Les votants MUST être les joueurs
**connectés** au lancement (pas le joueur visé par /kick). Le vote MUST se terminer au bout de **2 min**, ou dès que
tous ont voté. Il ne MUST compter que si **la moitié au moins des joueurs connectés** a voté (sinon « Pas assez de
votes ») ; alors la **majorité** l'emporte (égalité : refusé). Un seul vote à la fois. Quand un vote s'ouvre hors de
l'activité Chat, le tiroir gauche MUST s'ouvrir sur le chat. Les anciens votes d'hôte restent lisibles dans
l'historique.

#### Scenario: Trop peu de votes
- **WHEN** je propose une activité, 4 joueurs sont connectés et personne d'autre ne vote en 2 min
- **THEN** la carte affiche « Pas assez de votes : 1 sur 2 » et rien ne change

#### Scenario: Vote accepté
- **WHEN** les autres votent Oui
- **THEN** la carte affiche « Accepté » et la proposition s'applique tout de suite
