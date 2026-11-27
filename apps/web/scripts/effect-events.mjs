// Check 8 of check-source.mjs: a function returned by useEffectEvent is never called from a useLayoutEffect callback
// (eslint-plugin-react-hooks accepts it). Per file: the names bound by `const X = useEffectEvent(`, then every call
// `X(` inside a `useLayoutEffect(` argument list (bracket-matched, comments ignored).
export function effectEventCalls(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/.*$/gm, '$1');
  const names = [...code.matchAll(/\bconst\s+([A-Za-z_$][\w$]*)\s*=\s*useEffectEvent\s*\(/g)].map(m => m[1]);
  if (!names.length) return [];
  const out = [],
    at = i => code.slice(0, i).split('\n').length;
  for (const m of code.matchAll(/\buseLayoutEffect\s*\(/g)) {
    // the call's arguments: bracket-matched from the opening parenthesis (the callback and its dependencies)
    let i = m.index + m[0].length,
      depth = 1;
    const start = i;
    for (; depth && i < code.length; i++) depth += '([{'.includes(code[i]) ? 1 : ')]}'.includes(code[i]) ? -1 : 0;
    const body = code.slice(start, i - 1);
    for (const n of names)
      for (const c of body.matchAll(new RegExp(`(?<![\\w$.])${n.replace(/\$/g, '\\$')}\\s*\\(`, 'g')))
        out.push(
          `${at(start + c.index)}: « ${n}( » is an effect event called from a useLayoutEffect: use a useEffect or a plain callback`,
        );
  }
  return out;
}
