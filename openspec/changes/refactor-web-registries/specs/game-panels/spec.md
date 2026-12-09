## MODIFIED Requirements

### Requirement: Tiroir droit Profil / Extension / Partie
L'icône joueur en haut à droite (sa photo de profil, ou sa lettre sur sa couleur) MUST ouvrir un tiroir à droite avec
les onglets Profil (photo de profil du salon, pseudo, couleur, réaction au double-clic, puis la section Compte : code
utilisateur et bouton rouge pour en changer), Extension
(serveur, liste des salons, thème) et Partie. L'onglet Partie MUST montrer d'abord le choix de l'activité (Demi-disque
ou Roulette ou Chat ou Cartes), puis un séparateur horizontal, puis les paramètres propres à cette activité
(Demi-disque : sujet, extrémités, mode de scrutin, temps de réponse ; Roulette : un rappel que la roue se règle dans
la zone de jeu ; Chat : rien à régler). Le Sondage et le Navigateur n'y figurent pas : ce sont des applications
personnelles. Seul l'hôte MUST pouvoir les changer et
réinitialiser la partie ; les autres joueurs MUST voir toute la configuration en **lecture seule** (un résumé :
activité, jeu, joueurs, temps, réglages ; aucun contrôle grisé), avec le nom de l'hôte.
Chaque jeu à points a **son propre classement** (Demi-disque, Trou du cul, Tarot) : « Réinitialiser la partie », proposé
à l'hôte dans les activités à classement, MUST remettre à zéro le classement du jeu en cours seulement (les autres jeux
gardent le leur) ; le palmarès MUST n'être jamais effacé.

Une activité **annoncée** (« Bientôt » : déclarée par l'interface pour annoncer ou préparer une activité à venir, comme
une application « Bientôt ») MUST figurer dans la liste « Activité » de Partie, marquée « (bientôt) » et sans pouvoir être
choisie ; dans la fenêtre `/activity`, grisée avec « Bientôt » pour explication (ses formats aussi) ; et la commande
`/activity` qui la nomme MUST la dire, sous le chat, à moi seul (« Roulette arrive bientôt : pas encore jouable. »), sans
rien envoyer — sa suggestion la marque « (bientôt) ». Le serveur refuse de même de la lancer.

#### Scenario: Paramètres liés à l'activité
- **WHEN** l'hôte choisit l'activité « Roulette » dans l'onglet Partie
- **THEN** sous le séparateur, les paramètres du demi-disque sont remplacés par le rappel que la roue se règle dans la
  zone de jeu

#### Scenario: Un candidat ouvre l'onglet Partie
- **WHEN** un candidat ouvre l'onglet Partie
- **THEN** il voit le sujet et les extrémités sans pouvoir les modifier

#### Scenario: Une activité annoncée
- **WHEN** une activité est annoncée « Bientôt » et que l'hôte ouvre la liste « Activité » de Partie, ou qu'un joueur
  écrit `/activity` suivi de son nom
- **THEN** la liste la montre marquée « (bientôt) », grisée ; la commande répond « … arrive bientôt : pas encore
  jouable. » et rien ne change
