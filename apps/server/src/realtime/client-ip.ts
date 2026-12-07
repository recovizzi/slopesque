// The address a request comes from, for the limits per IP (unknown codes, the badge, downloads): with `TRUST_PROXY`
// (behind the reverse proxy) the first address of `X-Forwarded-For`, else the connection's own. The one place that
// reads it, for the WebSocket handshake and the HTTP routes alike.

/** `headers`: the request's (or the handshake's); `fallback`: the connection's own address; `trustProxy`: `TRUST_PROXY`. */
export function clientIp(
  headers: Record<string, string | string[] | undefined>,
  fallback: string,
  trustProxy: boolean,
): string {
  const forwarded = trustProxy
    ? String(headers['x-forwarded-for'] ?? '')
        .split(',')[0]
        ?.trim()
    : '';
  return forwarded || fallback;
}
