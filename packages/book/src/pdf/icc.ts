// The sRGB colour profile the PDFs declare (spec T-263, F-194): written here from the sRGB standard's own numbers
// (IEC 61966-2.1: its primaries adapted to the D50 white of the ICC's connection space, its tone curve) — a profile
// of ours, free to share, nothing copied. ICC version 2.1, a display profile: description, copyright, white point,
// the three colorants and one tone curve shared by the three channels (1024 steps).

const TAG_ALIGN = 4;

/** s15Fixed16 numbers of the profile. */
const D50 = [0.9642, 1, 0.8249] as const;
const RED = [0.4360747, 0.2225045, 0.0139322] as const;
const GREEN = [0.3850649, 0.7168786, 0.0971045] as const;
const BLUE = [0.1430804, 0.0606169, 0.7141733] as const;
const CURVE_STEPS = 1024;

export const SRGB_PROFILE_NAME = 'sRGB IEC61966-2.1';
const COPYRIGHT = 'No copyright, use freely';

const ascii = (s: string) => Uint8Array.from(s, c => c.charCodeAt(0));

class Bytes {
  readonly data: number[] = [];
  u8(n: number) {
    this.data.push(n & 0xff);
    return this;
  }
  u16(n: number) {
    return this.u8(n >>> 8).u8(n);
  }
  u32(n: number) {
    return this.u16(n >>> 16).u16(n & 0xffff);
  }
  s15(n: number) {
    return this.u32(Math.round(n * 65536) >>> 0);
  }
  sig(s: string) {
    for (const c of ascii(s)) this.u8(c);
    return this;
  }
  zeros(n: number) {
    for (let i = 0; i < n; i++) this.u8(0);
    return this;
  }
  pad() {
    while (this.data.length % TAG_ALIGN) this.u8(0);
    return this;
  }
}

const xyz = (v: readonly number[]) => new Bytes().sig('XYZ ').zeros(4).s15(v[0]).s15(v[1]).s15(v[2]);

/** textDescriptionType: the ASCII name (with its NUL), no Unicode nor ScriptCode name. */
function description(name: string): Bytes {
  const b = new Bytes()
    .sig('desc')
    .zeros(4)
    .u32(name.length + 1)
    .sig(name)
    .u8(0);
  return b.u32(0).u32(0).u16(0).u8(0).zeros(67);
}

/** The sRGB tone curve: linear near black, a 2.4 power beyond. */
export function srgbToLinear(x: number): number {
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
}

function curve(): Bytes {
  const b = new Bytes().sig('curv').zeros(4).u32(CURVE_STEPS);
  for (let i = 0; i < CURVE_STEPS; i++) b.u16(Math.round(srgbToLinear(i / (CURVE_STEPS - 1)) * 65535));
  return b;
}

/** The profile's bytes (the same every time). */
export function srgbProfile(): Uint8Array {
  const trc = curve();
  const tags: [string, Bytes][] = [
    ['desc', description(SRGB_PROFILE_NAME)],
    ['cprt', new Bytes().sig('text').zeros(4).sig(COPYRIGHT).u8(0)],
    ['wtpt', xyz(D50)],
    ['rXYZ', xyz(RED)],
    ['gXYZ', xyz(GREEN)],
    ['bXYZ', xyz(BLUE)],
    ['rTRC', trc],
    ['gTRC', trc],
    ['bTRC', trc],
  ];
  const tableEnd = 128 + 4 + 12 * tags.length;
  const body = new Bytes();
  const placed = new Map<Bytes, { offset: number; size: number }>();
  const table = new Bytes().u32(tags.length);
  for (const [sig, data] of tags) {
    let at = placed.get(data);
    if (!at) {
      body.pad();
      at = { offset: tableEnd + body.data.length, size: data.data.length };
      body.data.push(...data.data);
      placed.set(data, at);
    }
    table.sig(sig).u32(at.offset).u32(at.size);
  }
  body.pad();
  const size = tableEnd + body.data.length;
  const header = new Bytes()
    .u32(size)
    .zeros(4) // preferred CMM: none
    .u32(0x02100000)
    .sig('mntr')
    .sig('RGB ')
    .sig('XYZ ')
    .u16(2026)
    .u16(12)
    .u16(14)
    .zeros(6) // date and time: a fixed day, so the profile never changes
    .sig('acsp')
    .zeros(4 + 4 + 4 + 4 + 8) // platform, flags, manufacturer, model, attributes
    .u32(0) // perceptual
    .s15(D50[0])
    .s15(D50[1])
    .s15(D50[2])
    .zeros(4 + 16 + 28); // creator, profile id, reserved
  return Uint8Array.from([...header.data, ...table.data, ...body.data]);
}
