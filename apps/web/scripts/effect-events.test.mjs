import { describe, expect, it } from 'vitest';
import { effectEventCalls } from './effect-events.mjs';

describe('effect events called from a layout effect', () => {
  it('reports a call inside a useLayoutEffect', () => {
    const src = `const onX = useEffectEvent(() => 1);\nuseLayoutEffect(() => {\n  if (a) { onX(); }\n}, []);`;
    expect(effectEventCalls(src)).toHaveLength(1);
    expect(effectEventCalls(src)[0]).toMatch(/^3: /);
  });
  it('accepts a call from a useEffect, a comment, a longer name or a plain layout effect', () => {
    expect(effectEventCalls(`const onX = useEffectEvent(() => 1);\nuseEffect(() => { onX(); }, []);`)).toEqual([]);
    expect(
      effectEventCalls(`const onX = useEffectEvent(() => 1);\nuseLayoutEffect(() => { /* onX() */ preonX(); }, []);`),
    ).toEqual([]);
    expect(effectEventCalls(`useLayoutEffect(() => { onX(); }, []);`)).toEqual([]);
  });
});
