// How the chat says the rounds a change cancelled (the activity switch, a restart): « Tarot et Roulette en cours sont
// annulés », or « Tarot en cours est annulé(e) » for one.

/** `lost`: each cancelled round's name (what an activity answers to `cancel` or `restore`). */
export const lostRounds = (lost: string[]) =>
  `${lost.join(' et ')} en cours ${lost.length > 1 ? 'sont annulés' : 'est annulé(e)'}`;
