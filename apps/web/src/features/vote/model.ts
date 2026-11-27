// What a vote of the chat says, without React (model.test.ts): its count (its time left: lib/time.ts).

/** Yes, no, how many votes it needs to count, among how many players connected at its start. */
export const voteCount = (yes: number, no: number, need: number, voters: number) =>
  `Oui ${yes} · Non ${no} · il faut ${need} vote${need > 1 ? 's' : ''} pour que ça compte (${voters} connecté${voters > 1 ? 's' : ''})`;
