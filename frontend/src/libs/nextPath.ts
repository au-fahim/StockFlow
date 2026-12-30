/** Reads ?next= and accepts only pages of this site, so a link cannot send people elsewhere after sign-in. */
export function nextPath(fallback: string) {
  const next = new URLSearchParams(window.location.search).get('next');
  if (!next?.startsWith('/')) return fallback;
  const url = new URL(next, window.location.origin);
  if (url.origin !== window.location.origin || ['/login', '/register', '/forgot-password', '/portal/login'].includes(url.pathname)) return fallback;
  return `${url.pathname}${url.search}`;
}
