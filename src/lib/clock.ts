/**
 * Request-time clock for server components. Render functions must stay pure, so
 * "now" is read here, once per request, and passed down as a value.
 */
export function serverNow(): number {
  return Date.now();
}
