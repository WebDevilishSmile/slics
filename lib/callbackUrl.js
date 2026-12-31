// Stands in for this site while resolving: `.invalid` can never be a real host.
const BASE = 'https://slics.invalid';

// The page a signed-out driver was headed for, carried through sign-in as
// `?callbackUrl=` (middleware.js sets it). Only a path on this site is
// accepted: the value is resolved the way a browser would and must keep this
// site's origin, so another origin, `//host`, a backslash, or a tab or newline
// the URL parser drops (`/\t/evil.com` is `https://evil.com/`, docs/SECURITY.md
// #32) all fall back, and the parameter can't bounce someone off the site.
// What's returned is the resolved path, so nothing the parser would reread
// differently reaches `router.push` or `redirect`. `/` (the landing page)
// falls back too, and so does /sign-in itself, which redirects a signed-in
// member to this URL and would loop.
export function safeCallbackUrl(value, fallback = '/home') {
  const url = Array.isArray(value) ? value[0] : value;
  if (typeof url !== 'string' || !url.startsWith('/')) return fallback;
  if (url.startsWith('//') || url.includes('\\')) return fallback;
  let parsed;
  try {
    parsed = new URL(url, BASE);
  } catch {
    return fallback;
  }
  if (parsed.origin !== BASE) return fallback;
  const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  if (path === '/' || path.startsWith('/?')) return fallback;
  if (/^\/sign-in(?:[/?#]|$)/.test(path)) return fallback;
  return path;
}
