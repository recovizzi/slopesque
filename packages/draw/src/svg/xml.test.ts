import { describe, expect, it } from 'vitest';
import { attrs, colour, cssString, el, escapeAttr, escapeText, num, paint, xmlChars } from './xml.js';

describe('XML escaping', () => {
  it('escapes a text and an attribute', () => {
    expect(escapeText('<b>Tom & "Jerry"</b>')).toBe('&lt;b&gt;Tom &amp; "Jerry"&lt;/b&gt;');
    expect(escapeAttr(`a"b'c<d>&e\tf\ng\rh`)).toBe('a&quot;b&apos;c&lt;d&gt;&amp;e&#9;f&#10;g&#13;h');
  });

  it('drops the characters XML forbids, keeps emoji and accents', () => {
    const bad = String.fromCharCode(0xfffe) + 'f' + String.fromCharCode(0xffff);
    expect(xmlChars(`a\u0000b\u0008c\u000bd\u001fe${bad}`)).toBe('abcdef');
    expect(xmlChars('x\ud800y\udc00z')).toBe('xyz');
    expect(xmlChars('Inès 🌙\ttab\nline')).toBe('Inès 🌙\ttab\nline');
  });

  it('writes elements and attributes, leaving out empty ones', () => {
    expect(el('rect', { x: 1.2345, y: null, fill: 'a"b' })).toBe('<rect x="1.235" fill="a&quot;b"/>');
    expect(el('g', {}, '<a/>')).toBe('<g><a/></g>');
    expect(attrs({ a: undefined, b: 0 })).toBe(' b="0"');
  });

  it('rounds numbers, never NaN or -0', () => {
    expect(num(1.005, 1)).toBe('1');
    expect(num(-0.0001)).toBe('0');
    expect(num(NaN)).toBe('0');
    expect(num(Infinity)).toBe('0');
    expect(num(2.123456789, 6)).toBe('2.123457');
  });

  it('splits a colour into an opaque hex and its opacity', () => {
    expect(colour('#FF8800ff')).toEqual({ hex: '#ff8800', opacity: null });
    expect(colour('#ff880080')).toEqual({ hex: '#ff8800', opacity: 0.502 });
    expect(paint('fill', null)).toEqual({ fill: 'none' });
    expect(paint('stroke', '#00000000')).toEqual({ stroke: '#000000', 'stroke-opacity': 0 });
    expect(colour('red')).toEqual({ hex: 'red', opacity: null });
  });

  it('makes a CSS string literal safe', () => {
    expect(cssString('My "Font"\\\n')).toBe('My \\"Font\\"\\\\ ');
  });
});
