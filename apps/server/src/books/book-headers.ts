// The headers of every answer of the books host (T-187, T-199): a strict CSP (no inline script nor style: the
// manifest is read by `fetch`), no sniffing, no referrer, an isolated window, resources for this origin only (the
// preview picture aside), no powerful feature, never indexed, HSTS in https. No cookie is ever set.
import type { Response } from 'express';

export const BOOKS_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "font-src 'self'",
  "worker-src 'self' blob:",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

const PERMISSIONS = [
  'camera=()',
  'microphone=()',
  'geolocation=()',
  'payment=()',
  'usb=()',
  'serial=()',
  'bluetooth=()',
  'interest-cohort=()',
].join(', ');

export const CACHE = {
  none: 'no-cache',
  immutable: 'public, max-age=31536000, immutable',
  day: 'public, max-age=86400',
  hour: 'public, max-age=3600',
} as const;

export function booksHeaders(res: Response, https: boolean) {
  res.removeHeader('X-Powered-By');
  res.setHeader('Content-Security-Policy', BOOKS_CSP);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', PERMISSIONS);
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (https) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
}
