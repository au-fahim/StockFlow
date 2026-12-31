import { NextResponse, type NextRequest } from 'next/server';

type SessionCheck = { valid: boolean; refreshedCookies?: string[] };

async function checkSession(request: NextRequest): Promise<SessionCheck> {
  const apiBase = process.env.API_URL ?? 'http://localhost:5000';
  const cookieHeader = request.headers.get('cookie') ?? '';
  if (!cookieHeader) return { valid: false };
  const signedOut = (response: Response) => response.status === 401 || response.status === 403;

  try {
    const meUrl = new URL('/api/v1/auth/me', apiBase);
    const current = await fetch(meUrl, { headers: { cookie: cookieHeader }, cache: 'no-store', signal: AbortSignal.timeout(2500) });
    if (!signedOut(current)) return { valid: true };

    const refreshUrl = new URL('/api/v1/auth/refresh', apiBase);
    const refreshed = await fetch(refreshUrl, { method: 'POST', headers: { cookie: cookieHeader }, cache: 'no-store', signal: AbortSignal.timeout(2500) });
    // 409 means another request is renewing this session, so the customer is still signed in.
    if (!refreshed.ok) return { valid: !signedOut(refreshed) };

    const refreshedCookies = refreshed.headers.getSetCookie();
    if (!refreshedCookies.length) return { valid: false };
    const updatedCookieHeader = [cookieHeader, ...refreshedCookies.map((cookie) => cookie.split(';', 1)[0])].filter(Boolean).join('; ');
    const verified = await fetch(meUrl, { headers: { cookie: updatedCookieHeader }, cache: 'no-store', signal: AbortSignal.timeout(2500) });
    return verified.ok ? { valid: true, refreshedCookies } : { valid: false };
  } catch {
    // No answer is not a sign-out. The page loads its data from the API, which checks the session itself.
    return { valid: true };
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/portal/login') return NextResponse.next();

  if (pathname === '/dashboard/admin' || pathname.startsWith('/dashboard/admin/')) {
    return NextResponse.redirect(new URL('/portal', request.url));
  }

  const session = await checkSession(request);
  if (session.valid) {
    const response = NextResponse.next();
    for (const cookie of session.refreshedCookies ?? []) response.headers.append('set-cookie', cookie);
    return response;
  }

  const portalRoute = pathname === '/portal' || pathname.startsWith('/portal/');
  const loginUrl = new URL(portalRoute ? '/portal/login' : '/login', request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/dashboard/user/:path*', '/dashboard/admin/:path*', '/portal/:path*'],
};
