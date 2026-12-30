import type { CookieOptions, Request, Response } from 'express';
import status from 'http-status';
import z from 'zod';
import config from '../../config';
import { currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import AppError from '../../utils/appError';
import send from '../../utils/sendResponse';
import { ACCESS_SECONDS, AuthService, REFRESH_SECONDS, signAccess } from './auth.service';
import { GOOGLE_STATE_SECONDS, GoogleService, GoogleSignInError } from './google.service';

const cookie: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production' || process.env.ENVIRONMENT === 'production',
  path: '/',
};

function setCookies(res: Response, tokens: { accessToken: string; refreshToken: string }) {
  res.cookie('accessToken', tokens.accessToken, { ...cookie, maxAge: ACCESS_SECONDS * 1000 });
  res.cookie('refreshToken', tokens.refreshToken, { ...cookie, maxAge: REFRESH_SECONDS * 1000 });
}

const device = (req: Request) => ({
  userAgent: req.headers['user-agent'] ?? '',
  ipAddress: req.ip ?? '',
});

const register = catchAsync(async (req, res) => {
  await AuthService.register(req.body);
  send(res, {
    status: status.ACCEPTED,
    message: 'If this address can be registered, a verification code has been sent.',
  });
});

const verifyRegistration = catchAsync(async (req, res) => {
  setCookies(res, await AuthService.verifyRegistration(req.body, device(req)));
  send(res, { message: 'Email verified and signed in' });
});

const resendRegistration = catchAsync(async (req, res) => {
  await AuthService.resendRegistration(req.body);
  send(res, {
    status: status.ACCEPTED,
    message: 'If a registration is pending, a new verification code has been sent.',
  });
});

const login = catchAsync(async (req, res) => {
  setCookies(res, await AuthService.login(req.body, device(req)));
  send(res, { message: 'Signed in' });
});

const refresh = catchAsync(async (req, res) => {
  setCookies(res, await AuthService.refresh(req.cookies?.refreshToken ?? ''));
  send(res, { message: 'Session refreshed' });
});

const logout = catchAsync(async (req, res) => {
  await AuthService.logout(req.cookies?.refreshToken ?? '');
  res.clearCookie('accessToken', cookie);
  res.clearCookie('refreshToken', cookie);
  send(res, { message: 'Signed out' });
});

const me = catchAsync(async (req, res) => {
  const user = currentUser(req);
  send(res, {
    message: 'Current user',
    data: {
      ...user,
      membership: user.memberships.length === 1 ? user.memberships[0] : null,
    },
  });
});

const socketToken = catchAsync(async (req, res) => {
  const user = currentUser(req);
  send(res, {
    message: 'Socket token',
    data: { token: signAccess(user.userId, user.sessionId, 60) },
  });
});

const sessions = catchAsync(async (req, res) => {
  const user = currentUser(req);
  send(res, {
    message: 'Sessions',
    data: await AuthService.listSessions(user.userId, user.sessionId),
  });
});

const endSession = catchAsync(async (req, res) => {
  await AuthService.endSession(currentUser(req).userId, z.uuid().parse(req.params.sessionId));
  send(res, { message: 'Session ended' });
});

const changePassword = catchAsync(async (req, res) => {
  const user = currentUser(req);
  await AuthService.changePassword(user.userId, user.sessionId, req.body);
  send(res, { message: 'Password changed' });
});

const forgotPassword = catchAsync(async (req, res) => {
  await AuthService.forgotPassword(req.body);
  send(res, {
    status: status.ACCEPTED,
    message: 'If an account exists for this address, a password reset code has been sent.',
  });
});

const resetPassword = catchAsync(async (req, res) => {
  await AuthService.resetPassword(req.body);
  send(res, { message: 'Password reset. Please sign in with your new password.' });
});

const googleCookie: CookieOptions = { ...cookie, path: '/api/v1/auth/google' };

const providers = catchAsync(async (_req, res) => {
  send(res, { message: 'Sign-in options', data: { google: GoogleService.isEnabled() } });
});

const googleStart = catchAsync(async (req, res) => {
  if (!GoogleService.isEnabled()) throw new AppError(status.NOT_FOUND, 'Google sign-in is not set up');
  const flow = GoogleService.start(req.query.next);
  res.cookie('googleState', flow.cookie, { ...googleCookie, maxAge: GOOGLE_STATE_SECONDS * 1000 });
  res.set('Cache-Control', 'no-store').redirect(flow.url);
});

/** The browser arrives here from Google, so every result is a page, never JSON. */
const googleCallback = catchAsync(async (req, res) => {
  if (!GoogleService.isEnabled()) throw new AppError(status.NOT_FOUND, 'Google sign-in is not set up');
  const flow = GoogleService.readFlow(req.cookies?.googleState);
  res.clearCookie('googleState', googleCookie);
  res.set('Cache-Control', 'no-store');
  try {
    setCookies(res, await GoogleService.finish(req.query, flow, device(req)));
    res.redirect(`${config.frontend_url}${flow?.next || '/dashboard/user'}`);
  } catch (error) {
    if (!(error instanceof GoogleSignInError)) console.error('Google sign-in failed:', error);
    const query = new URLSearchParams({ google: error instanceof GoogleSignInError ? error.code : 'failed' });
    if (flow?.next) query.set('next', flow.next);
    res.redirect(`${config.frontend_url}/login?${query}`);
  }
});

export const AuthController = {
  providers,
  googleStart,
  googleCallback,
  register,
  verifyRegistration,
  resendRegistration,
  forgotPassword,
  resetPassword,
  login,
  refresh,
  logout,
  me,
  socketToken,
  sessions,
  endSession,
  changePassword,
};
