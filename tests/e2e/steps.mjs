// The step filter of the suites that have one (book.mjs, draw.mjs): `node book.mjs --only <step>[,<step>]` runs those
// steps alone, in the suite's order, each after the setup it declares; no flag, every step in its order, as before.
//
// A suite is a table of steps `{ name, needs, makes, run }` and a table of setups `{ needs, build }`, by name:
// - `needs`: the setups a step (or a setup) uses — the server, the room, a player, a book or a project made — given to
//   its `run` (`build`) as an object by name; each setup is built once, the first time something needs it;
// - `makes`: the setups a step's product stands for (the books it made, the file it downloaded): once it has run, they
//   are not built again, and its return value is their value. The whole suite thus builds its books, its projects…
//   by its own steps, as it always did; a seed builds them only for a step run without the step that makes them.
// A setup's `build` gets, after what it needs, `wanted`: every setup the run will use (a setup may adapt to it).

/** What `--only` asks for: null without the flag (the whole suite), else the steps' names in the suite's order.
 *  `--only a,b`, `--only=a,b`, the flag given twice: the names added up. Throws, saying the valid names, on an unknown
 *  step, a flag without a name, or any other argument. */
export function parseOnly(argv, names) {
  const asked = [];
  let seen = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    let value;
    if (arg === '--only') value = argv[++i];
    else if (arg.startsWith('--only=')) value = arg.slice('--only='.length);
    else throw new Error(`unknown argument « ${arg} » — usage: --only <step>[,<step>]`);
    seen = true;
    const list = (value ?? '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    if (!list.length) throw new Error(`--only without a step — the steps: ${names.join(', ')}`);
    asked.push(...list);
  }
  if (!seen) return null;
  const unknown = asked.filter(n => !names.includes(n));
  if (unknown.length) throw new Error(`unknown step(s): ${unknown.join(', ')} — the steps: ${names.join(', ')}`);
  return names.filter(n => asked.includes(n));
}

/** The setups `steps` use, directly or through other setups. */
export function wantedBy(steps, setups) {
  const wanted = new Set();
  const add = name => {
    if (wanted.has(name)) return;
    if (!setups[name]) throw new Error(`a step needs « ${name} », which no setup builds`);
    wanted.add(name);
    for (const n of setups[name].needs ?? []) add(n);
  };
  for (const s of steps) for (const n of s.needs ?? []) add(n);
  return wanted;
}

/** The suite's steps, those `argv`'s `--only` names or all, each after what it needs. Exits with 2 (the valid steps
 *  said) on a wrong argument. Resolves with the setups' values (a player to close…). */
export async function runSteps(steps, setups, argv = process.argv.slice(2)) {
  const names = steps.map(s => s.name);
  let only;
  try {
    only = parseOnly(argv, names);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  const chosen = only ? steps.filter(s => only.includes(s.name)) : steps;
  const wanted = wantedBy(chosen, setups);
  const values = {};
  const pending = new Map();
  const need = name => {
    if (name in values) return Promise.resolve(values[name]);
    if (!pending.has(name))
      pending.set(
        name,
        (async () => {
          const value = await setups[name].build({ ...(await gather(setups[name].needs)), wanted });
          values[name] = value;
          return value;
        })(),
      );
    return pending.get(name);
  };
  const gather = async (names = []) => {
    const got = {};
    for (const n of names) got[n] = await need(n);
    return got;
  };
  if (only) console.log(`(--only ${only.join(',')}: ${chosen.length} step(s), their setup built for them)`);
  for (const step of chosen) {
    const got = await gather(step.needs);
    const t0 = performance.now();
    const result = await step.run(got);
    // indented: never read as a check (suites.mjs `tally`)
    console.log(`  (step ${step.name}: ${((performance.now() - t0) / 1000).toFixed(1)} s)`);
    for (const n of step.makes ?? []) if (!(n in values)) values[n] = result;
  }
  return values;
}
