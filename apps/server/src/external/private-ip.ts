// Which addresses a player's link must never reach: loopback, private, link-local, shared and reserved ranges, IPv4
// written inside IPv6 included.
import net from 'node:net';

/** The IPv6 ranges that are not the public internet: unspecified and loopback, the deprecated IPv4-compatible
 * `::/96`, unique local, link-local and the deprecated site-local. */
const INTERNAL_V6 = new net.BlockList();
for (const [prefix, bits] of [
  ['::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
] as const)
  INTERNAL_V6.addSubnet(prefix, bits, 'ipv6');

export function privateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number) as [number, number];
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 198 && (b === 18 || b === 19)) ||
      a >= 224
    );
  }
  const v = ip.toLowerCase();
  // an IPv4 inside an IPv6 (« ::ffff:127.0.0.1 », that URL parsing writes « ::ffff:7f00:1 »; NAT64 « 64:ff9b::… »):
  // unwrapped, then checked as IPv4
  const wrapped = /^(?:::ffff:|::ffff:0:|64:ff9b::)(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/.exec(v);
  if (wrapped)
    return privateIp(
      wrapped[1] ??
        [
          parseInt(wrapped[2]!, 16) >> 8,
          parseInt(wrapped[2]!, 16) & 255,
          parseInt(wrapped[3]!, 16) >> 8,
          parseInt(wrapped[3]!, 16) & 255,
        ].join('.'),
    );
  return v.startsWith('::ffff:') || v.startsWith('64:ff9b:') || inRanges(v);
}

const inRanges = (v6: string) => {
  try {
    return INTERNAL_V6.check(v6, 'ipv6');
  } catch {
    return true; // not an address we can read: not one to reach
  }
};
