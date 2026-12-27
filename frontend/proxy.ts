import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === '/portal/login') return NextResponse.next();

  if (pathname === '/dashboard/admin' || pathname.startsWith('/dashboard/admin/')) {
    return NextResponse.redirect(new URL('/portal', request.url));
  }

  const hasSessionCookie = request.cookies.has('accessToken') || request.cookies.has('refreshToken');
  if (hasSessionCookie) return NextResponse.next();

  const portalRoute = pathname === '/portal' || pathname.startsWith('/portal/');
  const loginUrl = new URL(portalRoute ? '/portal/login' : '/login', request.url);
  loginUrl.searchParams.set('next', `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/dashboard/user/:path*', '/dashboard/admin/:path*', '/portal/:path*'],
};
