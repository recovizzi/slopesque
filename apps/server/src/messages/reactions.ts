/** A message's reactions as a view carries them: each emoji and who gave it, in the order the reactions were given. */
export function reactionsOf(rows: readonly { emoji: string; accountId: string }[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const x of rows) (out[x.emoji] ??= []).push(x.accountId);
  return out;
}
