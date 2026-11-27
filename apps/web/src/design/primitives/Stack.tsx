// A flex layout: its children in a column (the default) or a row, spaced by a token. Props: `dir` (`col` | `row`),
// `gap` (1 → 8: the token `--space-N`; 4 by default), `align`, `justify` (flex values), `wrap`, `as` (the element:
// `div`, `ul`, `section`…, `div` by default); the other attributes go to the element. No outer margin.
// CSS custom property: `--stack-gap`. Class: `.stack` (`.row`, `.wrap`).
import type { ComponentProps, CSSProperties, ElementType } from 'react';
import { cls } from '../cls';

export type StackGap = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type StackProps = Omit<ComponentProps<'div'>, 'dir'> & {
  dir?: 'col' | 'row';
  gap?: StackGap;
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between';
  wrap?: boolean;
  as?: ElementType;
};

const flex = { start: 'flex-start', end: 'flex-end', between: 'space-between' } as const;
const value = (v: string) => flex[v as keyof typeof flex] ?? v;

export function Stack({
  dir = 'col',
  gap = 4,
  align,
  justify,
  wrap,
  as: Tag = 'div',
  className,
  style,
  ...rest
}: StackProps) {
  const own: Record<string, string> = { '--stack-gap': `var(--space-${gap})` };
  if (align) own.alignItems = value(align);
  if (justify) own.justifyContent = value(justify);
  return (
    <Tag
      className={cls('stack', dir === 'row' && 'row', wrap && 'wrap', className)}
      style={{ ...style, ...own } as CSSProperties}
      {...rest}
    />
  );
}
