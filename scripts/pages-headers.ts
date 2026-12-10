/**
 * The Cloudflare Pages `_headers` file for the web client (#130, SPEC §7). Pure: the API origin is
 * only known at deploy time, so the deploy step passes it in (see pages-headers.cli.mjs).
 */

/** Rejects anything that isn't a plain https origin, so nothing odd lands in the policy. */
function apiOriginHost(apiOrigin: string): string {
  let url: URL;
  try {
    url = new URL(apiOrigin);
  } catch {
    throw new Error(`the API origin must be a valid https URL (got "${apiOrigin}")`);
  }
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error(`the API origin must be a valid https URL (got "${apiOrigin}")`);
  return url.host;
}

/** The policy for the site; only the API origin may be connected to besides the site itself. */
export function contentSecurityPolicy(apiOrigin: string): string {
  const host = apiOriginHost(apiOrigin);
  return [
    "default-src 'self'",
    "script-src 'self'",
    // The Google Fonts link in apps/web/index.html. If it's self-hosted, drop this entry and font-src.
    "style-src 'self' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src 'self' data:",
    `connect-src 'self' https://${host} wss://${host}`,
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

/** The contents of `_headers`: one rule for every path. */
export function pagesHeaders(apiOrigin: string): string {
  return [
    "/*",
    `  Content-Security-Policy: ${contentSecurityPolicy(apiOrigin)}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
    "",
  ].join("\n");
}
