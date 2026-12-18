// A number as French writes it, for the sentences the model says (the print check, the spine's width).

/** `n` with at most `decimals` decimals, a comma. */
export const frNumber = (n: number, decimals = 1): string =>
  (Math.round(n * 10 ** decimals) / 10 ** decimals).toString().replace('.', ',');
