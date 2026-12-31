import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import config from '../../config';
import { prisma } from '../../lib/prisma';
import { storeBusiness } from '../../utils/store';
import type { IDevice, TAuthTokens } from './auth.interface';
import { startSession } from './auth.service';

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const GOOGLE_STATE_SECONDS = 10 * 60;

export type TGoogleProblem = 'cancelled' | 'failed' | 'staff' | 'inactive' | 'unverified' | 'use_password';

/** The code is sent to the login page, which shows the matching message. */
export class GoogleSignInError extends Error {
  constructor(readonly code: TGoogleProblem) {
    super(`Google sign-in stopped: ${code}`);
  }
}

const stateSecret = createHmac('sha256', config.jwt_refresh_secret).update('stockflow:google-state:v1').digest();

const stateSchema = z.object({ state: z.string(), nonce: z.string(), verifier: z.string(), next: z.string() });
const idTokenSchema = z.object({
  iss: z.enum(['https://accounts.google.com', 'accounts.google.com']),
  aud: z.string(),
  sub: z.string().min(1).max(255),
  exp: z.number(),
  nonce: z.string(),
  email: z.email(),
  email_verified: z.boolean().default(false),
  hd: z.string().optional(),
  name: z.string().optional(),
});
type TGoogleProfile = z.infer<typeof idTokenSchema>;

const random = () => randomBytes(32).toString('base64url');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const redirectUri = () => `${config.frontend_url}/api/v1/auth/google/callback`;

const isEnabled = () => Boolean(config.google.clientId && config.google.clientSecret && config.frontend_url);

/** Accepts only pages of the shop, so a link cannot send people elsewhere after sign-in. */
export const shopPath = (next: unknown) => {
  if (typeof next !== 'string' || !next.startsWith('/') || next.length > 500) return '';
  try {
    const shop = new URL(String(config.frontend_url));
    const url = new URL(next, shop);
    return url.origin === shop.origin && !url.pathname.startsWith('//') ? `${url.pathname}${url.search}` : '';
  } catch {
    return '';
  }
};

const start = (next: unknown) => {
  const flow = { state: random(), nonce: random(), verifier: random(), next: shopPath(next) };
  const query = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: redirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash('sha256').update(flow.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return {
    url: `${AUTHORIZE_URL}?${query}`,
    cookie: jwt.sign(flow, stateSecret, { expiresIn: GOOGLE_STATE_SECONDS, algorithm: 'HS256' }),
  };
};

const readFlow = (cookie: unknown) => {
  try {
    return stateSchema.parse(jwt.verify(String(cookie), stateSecret, { algorithms: ['HS256'] }));
  } catch {
    return null;
  }
};

const fetchProfile = async (code: string, verifier: string, nonce: string): Promise<TGoogleProfile> => {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: config.google.clientId,
      client_secret: config.google.clientSecret,
      redirect_uri: redirectUri(),
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new GoogleSignInError('failed');
  const { id_token } = z.object({ id_token: z.string() }).parse(await response.json());
  // The token comes straight from Google over TLS, so its claims are checked but not its signature (OpenID Connect Core 3.1.3.7).
  const profile = idTokenSchema.parse(jwt.decode(id_token));
  if (profile.aud !== config.google.clientId || profile.exp * 1000 <= Date.now() || !same(profile.nonce, nonce)) {
    throw new GoogleSignInError('failed');
  }
  if (!profile.email_verified) throw new GoogleSignInError('unverified');
  return profile;
};

/** Google owns these addresses. Others may have changed hands since Google checked them. */
const googleOwnsEmail = (profile: TGoogleProfile) =>
  Boolean(profile.hd) || /@(gmail|googlemail)\.com$/i.test(profile.email);

const signInCustomer = async (profile: TGoogleProfile, device: IDevice): Promise<TAuthTokens> => {
  const email = profile.email.toLowerCase();
  const name = profile.name?.trim().slice(0, 120) || email.split('@')[0] || 'Customer';
  const business = await storeBusiness();
  return prisma.$transaction(async (tx) => {
    const include = { memberships: { where: { status: { not: 'REMOVED' as const } }, select: { id: true } } };
    const user =
      (await tx.user.findUnique({ where: { googleId: profile.sub }, include })) ??
      (await tx.user.findUnique({ where: { email }, include }));

    if (!user) {
      const created = await tx.user.create({
        data: { name, email, googleId: profile.sub, status: 'ACTIVE', customers: { create: { businessId: business.id, name } } },
      });
      return startSession(tx, created.id, device, 'GOOGLE');
    }
    if (user.memberships.length) throw new GoogleSignInError('staff');
    if (user.deletedAt || user.status !== 'ACTIVE') throw new GoogleSignInError('inactive');
    if (user.googleId !== profile.sub) {
      if (user.googleId || !googleOwnsEmail(profile)) throw new GoogleSignInError('use_password');
      await tx.user.update({ where: { id: user.id }, data: { googleId: profile.sub } });
    }
    await tx.customerProfile.upsert({
      where: { businessId_userId: { businessId: business.id, userId: user.id } },
      create: { businessId: business.id, userId: user.id, name: user.name, phone: user.phone },
      update: {},
    });
    return startSession(tx, user.id, device, 'GOOGLE');
  });
};

const finish = async (
  query: { code?: unknown; state?: unknown; error?: unknown },
  flow: ReturnType<typeof readFlow>,
  device: IDevice,
) => {
  if (!flow || typeof query.state !== 'string' || !same(query.state, flow.state)) throw new GoogleSignInError('failed');
  if (query.error === 'access_denied') throw new GoogleSignInError('cancelled');
  if (typeof query.code !== 'string') throw new GoogleSignInError('failed');
  return signInCustomer(await fetchProfile(query.code, flow.verifier, flow.nonce), device);
};

export const GoogleService = { isEnabled, start, readFlow, finish };
