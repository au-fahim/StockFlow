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

/** The login page that brings the customer back to the page they are on now. */
export function loginPath() {
  const { pathname, search } = window.location;
  if (['/login', '/register', '/forgot-password'].includes(pathname)) return `/login${search}`;
  return pathname === '/' ? '/login' : `/login?next=${encodeURIComponent(`${pathname}${search}`)}`;
}

const GOOGLE_KEY = 'stockflow-google-sign-in';
/** Google sign-in leaves the site, so the welcome message has to wait until the customer is back. */
export const markGoogleReturn = () => sessionStorage.setItem(GOOGLE_KEY, '1');
export const takeGoogleReturn = () => {
  const marked = sessionStorage.getItem(GOOGLE_KEY) !== null;
  sessionStorage.removeItem(GOOGLE_KEY);
  return marked;
};
