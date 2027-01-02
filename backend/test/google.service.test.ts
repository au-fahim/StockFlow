import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  userFindUnique: vi.fn(),
  userCreate: vi.fn(),
  userUpdate: vi.fn(),
  profileUpsert: vi.fn(),
  sessionCreate: vi.fn(),
  sessionFindUnique: vi.fn(),
}));

vi.mock('../src/app/lib/redis', () => ({ redis: {} }));
vi.mock('../src/app/utils/store', () => ({ storeBusiness: async () => ({ id: 'store' }) }));
vi.mock('../src/app/lib/prisma', () => {
  const client = {
    user: { findUnique: mocks.userFindUnique, create: mocks.userCreate, update: mocks.userUpdate },
    customerProfile: { upsert: mocks.profileUpsert },
    session: { create: mocks.sessionCreate, findUnique: mocks.sessionFindUnique },
  };
  return { prisma: { ...client, $transaction: (run: (tx: typeof client) => unknown) => run(client) } };
});

import config from '../src/app/config';
import { loadAuth } from '../src/app/middlewares/auth';
import { signAccess } from '../src/app/modules/auth/auth.service';
import { GoogleService, shopPath } from '../src/app/modules/auth/google.service';

const device = { userAgent: 'test', ipAddress: '127.0.0.1' };
const customer = { id: 'user-1', name: 'Asha', phone: null, status: 'ACTIVE', deletedAt: null, googleId: null as string | null, memberships: [] as { id: string }[] };

/** Runs a whole sign-in; `claims` changes what Google says about the person. */
const signIn = async (claims: Record<string, unknown> = {}, query: Record<string, unknown> = {}) => {
  const started = GoogleService.start('/checkout');
  const flow = GoogleService.readFlow(started.cookie);
  const id_token = jwt.sign(
    { iss: 'https://accounts.google.com', aud: 'client-id', sub: 'google-1', nonce: flow?.nonce, email: 'Asha@gmail.com', email_verified: true, name: 'Asha', exp: Math.floor(Date.now() / 1000) + 60, ...claims },
    'google',
  );
  vi.mocked(fetch).mockResolvedValue(Response.json({ id_token }));
  return GoogleService.finish({ code: 'code', state: new URL(started.url).searchParams.get('state'), ...query }, flow, device);
};

beforeEach(() => {
  config.google.clientId = 'client-id';
  config.google.clientSecret = 'client-secret';
  vi.stubGlobal('fetch', vi.fn());
  mocks.userFindUnique.mockResolvedValue(null);
  mocks.userCreate.mockResolvedValue({ id: 'user-new' });
  mocks.sessionCreate.mockResolvedValue({ id: 'session-1' });
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

describe('Google sign-in', () => {
  it('creates a customer without a role or password for a new address', async () => {
    await expect(signIn()).resolves.toHaveProperty('accessToken');
    const { data } = mocks.userCreate.mock.calls[0]?.[0] ?? {};
    expect(data).toMatchObject({ email: 'asha@gmail.com', googleId: 'google-1', customers: { create: { businessId: 'store' } } });
    expect(data).not.toHaveProperty('memberships');
    expect(data).not.toHaveProperty('passwordHash');
    expect(mocks.sessionCreate.mock.calls[0]?.[0].data.signInMethod).toBe('GOOGLE');
  });

  it('links an existing customer and leaves the rest of the account alone', async () => {
    mocks.userFindUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(customer);
    await signIn();
    expect(mocks.userUpdate).toHaveBeenCalledExactlyOnceWith({ where: { id: 'user-1' }, data: { googleId: 'google-1' } });
    expect(mocks.userCreate).not.toHaveBeenCalled();
  });

  it.each([
    ['staff', { memberships: [{ id: 'member-1' }] }, {}],
    ['staff', { memberships: [{ id: 'member-1' }], googleId: 'google-1' }, {}],
    ['inactive', { status: 'SUSPENDED' }, {}],
    ['use_password', { googleId: 'google-other' }, {}],
    ['use_password', {}, { email: 'asha@example.com' }],
  ])('refuses with %s for %j', async (code, account, claims) => {
    mocks.userFindUnique.mockResolvedValue({ ...customer, ...account });
    await expect(signIn(claims)).rejects.toMatchObject({ code });
    expect(mocks.userUpdate).not.toHaveBeenCalled();
    expect(mocks.sessionCreate).not.toHaveBeenCalled();
  });

  it.each([
    ['another app', { aud: 'other-client' }],
    ['a replayed sign-in', { nonce: 'other-nonce' }],
    ['an expired token', { exp: 1000 }],
    ['another issuer', { iss: 'https://evil.example' }],
    ['an unverified email', { email_verified: false }],
  ])('refuses a token from %s', async (_name, claims) => {
    await expect(signIn(claims)).rejects.toThrow();
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
  });

  it('refuses a wrong state and a changed cookie before calling Google', async () => {
    await expect(signIn({}, { state: 'guess' })).rejects.toMatchObject({ code: 'failed' });
    expect(GoogleService.readFlow(jwt.sign({ state: 's', nonce: 'n', verifier: 'v', next: '' }, 'guess'))).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps the return address inside the shop', () => {
    expect(shopPath('/checkout?a=1')).toBe('/checkout?a=1');
    for (const next of ['https://evil.example', '//evil.example', '/\\evil.example', '/.//evil.example', undefined]) expect(shopPath(next)).toBe('');
  });

  it('ends a Google session once the person joins a team', async () => {
    const membership = { id: 'member-1', businessId: 'store', role: 'ADMIN', assignments: [], suspendedMemberships: [] };
    mocks.userFindUnique.mockResolvedValue({ ...customer, email: 'asha@gmail.com', memberships: [membership] });
    const session = { id: 'session-1', userId: 'user-1', revokedAt: null, expiresAt: new Date(Date.now() + 60_000) };
    const token = signAccess('user-1', 'session-1');
    mocks.sessionFindUnique.mockResolvedValue({ ...session, signInMethod: 'GOOGLE' });
    await expect(loadAuth(token)).rejects.toMatchObject({ code: 401 });
    mocks.sessionFindUnique.mockResolvedValue({ ...session, signInMethod: 'PASSWORD' });
    await expect(loadAuth(token)).resolves.toMatchObject({ memberships: [{ role: 'ADMIN' }] });
  });
});
