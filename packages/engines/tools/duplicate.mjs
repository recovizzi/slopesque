// The « duplicate » loop shared by the robot duels: each deal is played twice, the two levels swapping seats, so the
// luck of the cards cancels out. `deal(i)` makes the i-th deal; `play(deal, swapped)` plays it (the first level in its
// own seats, or in the other's when `swapped`) and returns its outcome, or nothing when the deal did not finish;
// `margin(one, two)` is what the first level gained over the two plays. Returns the summed gain and the number of
// deals played twice.
export function duplicate(n, { deal, play, margin }) {
  let gain = 0,
    played = 0;
  for (let i = 0; i < n; i++) {
    const d = deal(i),
      one = play(d, false),
      two = play(d, true);
    if (!one || !two) continue;
    played++;
    gain += margin(one, two);
  }
  return { gain, played };
}
