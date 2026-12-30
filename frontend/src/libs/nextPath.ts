/** Reads ?next= and accepts only pages of this site, so a link cannot send people elsewhere after sign-in. */
export function nextPath(fallback: string) {
  const next = new URLSearchParams(window.location.search).get('next');
  if (!next?.startsWith('/')) return fallback;
  let url: URL;
  try {
    url = new URL(next, window.location.origin);
  } catch {
    return fallback;
  }
  // A path such as /.//host becomes //host, which browsers open as another site.
  if (url.pathname.startsWith('//') || url.origin !== window.location.origin || ['/login', '/register', '/forgot-password', '/portal/login'].includes(url.pathname)) return fallback;
  return `${url.pathname}${url.search}`;
}
