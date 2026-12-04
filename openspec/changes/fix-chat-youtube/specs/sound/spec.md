## ADDED Requirements

### Requirement: Lecteur YouTube du chat
Le lecteur YouTube d'un message du chat (voir `chat-activity`, Aperçu des liens) SHALL être une **source de son** dès
qu'il est lancé : propriétaire l'activité **Chat** (son icône, son nom), titre celui de la vidéo, détail
« Chat · YouTube » ; sa lecture, sa pause, son état (en lecture, en pause, finie) et `audible` (en lecture et pas
coupée dans le lecteur) suivent le lecteur, quel que soit l'endroit du panneau où il est (affiché dans sa bulle ou
caché). La source MUST rester tant que le lecteur est ouvert (même en pause ou finie) et partir **aussitôt** qu'il se
ferme (« Fermer la vidéo », une autre vidéo du chat, un autre salon, son message disparu, 10 minutes sans lecture).

Le **volume général** MUST s'appliquer au lecteur : avec l'accès à tous les sites, comme pour un site du Navigateur
(`volume du lecteur × général`, le crochet du son) ; sans lui, le volume du lecteur MUST suivre le général (coupé : 0)
dès le départ et à chaque changement. Jamais les deux à la fois.

#### Scenario: Pause depuis l'en-tête
- **WHEN** la vidéo du chat joue, le tiroir du chat fermé, et Léa clique Pause dans le lecteur de l'en-tête
- **THEN** la vidéo se met en pause ; « Ce qui joue » la montre « Chat · YouTube », en pause ; Lecture la reprend

#### Scenario: Couper le son
- **WHEN** la vidéo du chat joue et Léa coupe le son de Slopesque
- **THEN** on n'entend plus la vidéo, qui continue ; rétablir le son la fait entendre de nouveau

#### Scenario: Fermer la vidéo
- **WHEN** Léa ferme la vidéo du chat
- **THEN** sa source quitte « Ce qui joue » ; si rien d'autre ne joue, le lecteur de l'en-tête part 20 s plus tard
