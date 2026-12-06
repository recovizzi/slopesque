// The admin console's help: each command, its arguments and what it does.
export const HELP: Record<string, [string, string]> = {
  'rooms:create': ['[--key XXXX-XXXX] [--name …]', 'crée un salon (clé tirée au hasard si absente) et affiche sa clé'],
  'rooms:validate': [
    '<clé> [--name …]',
    "valide un salon qu'un joueur a « créé » (en attente) : le crée sur le serveur avec sa clé",
  ],
  'rooms:list': ['[--search …]', 'les salons : joueurs, dernière activité'],
  'rooms:delete': ['<clé> [--yes]', "supprime le salon et tout ce qu'il contient (définitif : aucune sauvegarde)"],
  'accounts:find': [
    '[--name …] [--room XXXX-XXXX] [--seen-after AAAA-MM-JJ]',
    'comptes correspondants (uuid, pseudos, salons, dates), jamais de code',
  ],
  'accounts:show': ['<uuid>', "le détail d'un compte"],
  'accounts:reset-code': [
    '<uuid> [--yes]',
    "donne au compte un code tiré au hasard, affiché une seule fois ; l'ancien est retiré",
  ],
  'accounts:delete': [
    '<uuid> | --code XXXX-XXXX-XXXX-XXXX [--yes]',
    'efface un joueur et tout ce qui le concerne : compte, places dans les salons, messages, palmarès (définitif)',
  ],
  'credit:reset': [
    '<clé> [--account <uuid>] [--yes]',
    "remet à zéro le crédit social d'un joueur, ou de tout le salon",
  ],
  'messages:delete': ['<id> [--yes]', 'retire un message (modération) : « Message retiré par un admin »'],
  'media:delete': ['<id> [--yes]', 'retire une image, un sticker ou un emoji (modération), partout où il sert'],
  decks: [
    '<nom>',
    'les créations (atouts, dos, noms de robots) de Paquets de cartes des comptes de ce pseudo : id, nom, images, poids (des noms : les noms)',
  ],
  'decks:delete': [
    '<id> [--yes]',
    'supprime une création de Paquets de cartes ; les salons qui la montraient reprennent le Classique',
  ],
  'proposals:list': ['<clé>', "les propositions d'un salon : id, titre, auteur, date, nombre d'avis"],
  'proposals:delete': [
    '<id> [--yes]',
    'supprime une proposition à tout moment (modération), avec ses avis et sa ligne du chat ; ses images libérées',
  ],
  'media:stats': ['', 'place occupée par usage, images du chat qui expirent dans les 24 h'],
  'purge:run': [
    '',
    'lance la purge planifiée tout de suite (messages et propositions de plus de 30 jours, images expirées)',
  ],
  'services:check': ['', 'état de Postgres, Redis, RustFS, des clés externes et de la place'],
};
