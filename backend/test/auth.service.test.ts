import { createHmac } from 'node:crypto';
import bcrypt from 'bcrypt';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  hgetall: vi.fn(),
  hget: vi.fn(),
  hincrby: vi.fn(),
  del: vi.fn(),
  exists: vi.fn(),
  watch: vi.fn(),
  unwatch: vi.fn(),
  multi: vi.fn(),
  redisSet: vi.fn(),
  redisGet: vi.fn(),
  userFindUnique: vi.fn(),
  userCreate: vi.fn(),
  sessionFindUnique: vi.fn(),
  sessionUpdateMany: vi.fn(),
  sessionCreate: vi.fn(),
  transaction: vi.fn(),
  sendRegistrationOtp: vi.fn(),
  storeBusiness: vi.fn(),
}));

vi.mock('../src/app/lib/redis', () => ({
  redis: {
    hgetall: mocks.hgetall,
    hget: mocks.hget,
    hincrby: mocks.hincrby,
    del: mocks.del,
    exists: mocks.exists,
    watch: mocks.watch,
    unwatch: mocks.unwatch,
    multi: mocks.multi,
    set: mocks.redisSet,
    get: mocks.redisGet,
  },
}));
vi.mock('../src/app/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.userFindUnique },
    session: {
      findUnique: mocks.sessionFindUnique,
      updateMany: mocks.sessionUpdateMany,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock('../src/app/utils/mailer', () => ({
  sendRegistrationOtp: mocks.sendRegistrationOtp,
}));
vi.mock('../src/app/utils/store', () => ({
  storeBusiness: mocks.storeBusiness,
}));

import config from '../src/app/config';
import { requireMember, type IAuthUser } from '../src/app/middlewares/auth';
import {
  AuthService,
  REFRESH_GRACE_SECONDS,
  REFRESH_SECONDS,
  REGISTRATION_OTP_MAX_ATTEMPTS,
  REGISTRATION_OTP_RESEND_COOLDOWN_SECONDS,
  REGISTRATION_OTP_SECONDS,
} from '../src/app/modules/auth/auth.service';

const sessionId = '4f9a1350-6697-4ab2-99e8-90b671173836';
const userId = '226202df-313f-4f36-a1ed-27c609166a60';
const businessId = '311aa2ed-e02d-47e9-9c2c-6b6f2b51e29c';
const device = { userAgent: 'test-agent', ipAddress: '127.0.0.1' };
const password = 'Test-Password-123!';

const hash = (value: string) =>
  createHmac('sha256', config.jwt_refresh_secret).update(value).digest('hex');
const otpSecret = createHmac('sha256', config.jwt_refresh_secret)
  .update('stockflow:registration-hmac-key:v1')
  .digest();
const otpHash = (email: string, otp: string) =>
  createHmac('sha256', otpSecret).update(`registration-otp:v1:${email}:${otp}`).digest('hex');
const pendingKey = (email: string) => `pending-registration:${email}`;

const transactionClient = {
  user: { findUnique: mocks.userFindUnique, create: mocks.userCreate },
  session: { create: mocks.sessionCreate },
};

// In-memory stand-in for the plain Redis hash/DEL/WATCH commands used by the service.
type PendingRecord = { fields: Record<string, string>; expiresAt: number };
const pending = new Map<string, PendingRecord>();
const expireCalls: Array<[string, number]> = [];
let now = Date.now();

const live = (key: string) => {
  const entry = pending.get(key);
  if (entry && entry.expiresAt <= now) {
    pending.delete(key);
    return undefined;
  }
  return entry;
};

const asStrings = (fields: Record<string, string | number>) =>
  Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, String(value)]));

const installRedisMock = () => {
  mocks.hgetall.mockImplementation(async (key: string) => ({ ...(live(key)?.fields ?? {}) }));
  mocks.hget.mockImplementation(async (key: string, field: string) => live(key)?.fields[field] ?? null);
  mocks.exists.mockImplementation(async (key: string) => (live(key) ? 1 : 0));
  mocks.hincrby.mockImplementation(async (key: string, field: string, increment: number) => {
    const entry = live(key);
    if (!entry) return increment;
    entry.fields[field] = String(Number(entry.fields[field] ?? 0) + increment);
    return Number(entry.fields[field]);
  });
  mocks.del.mockImplementation(async (key: string) => {
    if (!live(key)) return 0;
    pending.delete(key);
    return 1;
  });
  mocks.watch.mockResolvedValue('OK');
  mocks.unwatch.mockResolvedValue('OK');
  mocks.multi.mockImplementation(() => {
    const operations: Array<() => void> = [];
    const chain = {
      hset: (key: string, fields: Record<string, string | number>) => {
        operations.push(() => {
          const entry = live(key) ?? { fields: {}, expiresAt: Number.POSITIVE_INFINITY };
          entry.fields = { ...entry.fields, ...asStrings(fields) };
          pending.set(key, entry);
        });
        return chain;
      },
      expire: (key: string, ttl: number) => {
        operations.push(() => {
          const entry = pending.get(key);
          if (entry) entry.expiresAt = now + ttl * 1000;
          expireCalls.push([key, ttl]);
        });
        return chain;
      },
      del: (key: string) => {
        operations.push(() => {
          pending.delete(key);
        });
        return chain;
      },
      exec: async () => {
        for (const operation of operations) operation();
        return operations.map(() => [null, 1]);
      },
    };
    return chain;
  });
};

const activeSession = (tokenHash: string, expiresAt = new Date(Date.now() + 86_400_000)) => ({
  id: sessionId,
  userId,
  tokenHash,
  revokedAt: null,
  expiresAt,
});

const lastSentOtp = () => mocks.sendRegistrationOtp.mock.lastCall?.[1] as string;

beforeEach(() => {
  vi.clearAllMocks();
  pending.clear();
  expireCalls.length = 0;
  now = Date.now();
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  installRedisMock();
  mocks.redisSet.mockResolvedValue('OK');
  mocks.redisGet.mockResolvedValue(null);
  mocks.userFindUnique.mockResolvedValue(null);
  mocks.userCreate.mockResolvedValue({ id: userId });
  mocks.sessionFindUnique.mockResolvedValue(null);
  mocks.sessionUpdateMany.mockResolvedValue({ count: 1 });
  mocks.sessionCreate.mockResolvedValue({ id: sessionId });
  mocks.transaction.mockImplementation(
    async (callback: (tx: typeof transactionClient) => Promise<unknown>) =>
      callback(transactionClient),
  );
  mocks.sendRegistrationOtp.mockReset();
  mocks.sendRegistrationOtp.mockResolvedValue(undefined);
  mocks.storeBusiness.mockResolvedValue({ id: businessId });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('registration OTP', () => {
  it('stores a password hash and OTP HMAC in one expiring Redis hash without creating database records', async () => {
    const email = 'User@Example.test';
    await AuthService.register({ name: 'Test Account', email, password, phone: '01700000000' });

    expect(mocks.userFindUnique).toHaveBeenCalledWith({ where: { email: email.toLowerCase() } });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.userCreate).not.toHaveBeenCalled();
    expect(mocks.sessionCreate).not.toHaveBeenCalled();

    const entry = live(pendingKey(email.toLowerCase()));
    const deliveredOtp = lastSentOtp();
    expect(deliveredOtp).toMatch(/^\d{6}$/);
    expect(expireCalls).toEqual([[pendingKey(email.toLowerCase()), REGISTRATION_OTP_SECONDS]]);
    expect(entry?.fields).toMatchObject({
      name: 'Test Account',
      email: email.toLowerCase(),
      phone: '01700000000',
      attempts: '0',
      otpHash: otpHash(email.toLowerCase(), deliveredOtp),
      lastSentAt: String(now),
    });
    expect(await bcrypt.compare(password, entry?.fields.passwordHash ?? '')).toBe(true);
    expect(entry?.fields.passwordHash).not.toBe(password);
    expect(JSON.stringify(entry?.fields)).not.toContain(deliveredOtp);
    expect(JSON.stringify(entry?.fields)).not.toContain(password);
    expect(entry?.fields.requestId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('does not reveal existing accounts or send duplicate-registration email', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: userId, status: 'ACTIVE' });

    await expect(
      AuthService.register({ name: 'Test Account', email: 'known@example.test', password }),
    ).resolves.toBeUndefined();

    expect(mocks.hgetall).not.toHaveBeenCalled();
    expect(mocks.sendRegistrationOtp).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('propagates Redis failures to the global error handler', async () => {
    mocks.hgetall.mockRejectedValueOnce(new Error('Redis unavailable'));

    await expect(
      AuthService.register({ name: 'Test Account', email: 'offline@example.test', password }),
    ).rejects.toThrow('Redis unavailable');
    expect(mocks.sendRegistrationOtp).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('creates an active user, customer, and session in one transaction after correct verification', async () => {
    const email = 'verified@example.test';
    await AuthService.register({ name: 'Test Account', email, password });
    const deliveredOtp = lastSentOtp();
    const savedHash = live(pendingKey(email))?.fields.passwordHash ?? '';

    const tokens = await AuthService.verifyRegistration({ email, otp: deliveredOtp }, device);

    expect(tokens.accessToken).toBeTruthy();
    expect(tokens.refreshToken).toMatch(new RegExp(`^${sessionId}\\.`));
    expect(live(pendingKey(email))).toBeUndefined();
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.userCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: 'Test Account',
        email,
        phone: null,
        passwordHash: savedHash,
        status: 'ACTIVE',
        customers: { create: { businessId, name: 'Test Account', phone: null } },
      }),
    });
    expect(mocks.sessionCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId,
        userAgent: device.userAgent,
        ipAddress: device.ipAddress,
      }),
    });
  });

  it('does not allow a valid OTP to be consumed twice', async () => {
    const email = 'one-time@example.test';
    await AuthService.register({ name: 'Test Account', email, password });
    const deliveredOtp = lastSentOtp();

    await AuthService.verifyRegistration({ email, otp: deliveredOtp }, device);
    await expect(
      AuthService.verifyRegistration({ email, otp: deliveredOtp }, device),
    ).rejects.toMatchObject({ code: 400 });
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });

  it('rejects incorrect codes and locks out after five failed attempts', async () => {
    const email = 'wrong-code@example.test';
    await AuthService.register({ name: 'Test Account', email, password });
    const deliveredOtp = lastSentOtp();

    for (let attempt = 1; attempt < REGISTRATION_OTP_MAX_ATTEMPTS; attempt += 1) {
      await expect(
        AuthService.verifyRegistration({ email, otp: '000000' }, device),
      ).rejects.toMatchObject({ code: 400 });
      expect(live(pendingKey(email))?.fields.attempts).toBe(String(attempt));
    }
    await expect(
      AuthService.verifyRegistration({ email, otp: '000000' }, device),
    ).rejects.toMatchObject({ code: 429 });
    await expect(
      AuthService.verifyRegistration({ email, otp: deliveredOtp }, device),
    ).rejects.toMatchObject({ code: 429 });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('rejects expired OTPs', async () => {
    const email = 'expired@example.test';
    await AuthService.register({ name: 'Test Account', email, password });
    const deliveredOtp = lastSentOtp();

    now += REGISTRATION_OTP_SECONDS * 1000 + 1;
    await expect(
      AuthService.verifyRegistration({ email, otp: deliveredOtp }, device),
    ).rejects.toMatchObject({ code: 400 });
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it('enforces the resend cooldown, resets attempts, and invalidates the previous code', async () => {
    const email = 'resend@example.test';
    await AuthService.register({ name: 'Test Account', email, password, phone: '01711111111' });
    const firstOtp = lastSentOtp();
    const savedHash = live(pendingKey(email))?.fields.passwordHash ?? '';
    await expect(
      AuthService.verifyRegistration({ email, otp: '000000' }, device),
    ).rejects.toMatchObject({ code: 400 });

    await expect(AuthService.resendRegistration({ email })).rejects.toMatchObject({ code: 429 });

    now += REGISTRATION_OTP_RESEND_COOLDOWN_SECONDS * 1000;
    await AuthService.resendRegistration({ email });
    const secondOtp = lastSentOtp();
    expect(secondOtp).not.toBe(firstOtp);

    expect(live(pendingKey(email))?.fields).toMatchObject({
      name: 'Test Account',
      email,
      phone: '01711111111',
      passwordHash: savedHash,
      otpHash: otpHash(email, secondOtp),
      attempts: '0',
      lastSentAt: String(now),
    });
    expect(expireCalls.at(-1)).toEqual([pendingKey(email), REGISTRATION_OTP_SECONDS]);

    await expect(
      AuthService.verifyRegistration({ email, otp: firstOtp }, device),
    ).rejects.toMatchObject({ code: 400 });
    await AuthService.verifyRegistration({ email, otp: secondOtp }, device);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });

  it('rejects resend after expiration and ignores resend without a pending registration', async () => {
    await expect(
      AuthService.resendRegistration({ email: 'unknown@example.test' }),
    ).resolves.toBeUndefined();
    expect(mocks.sendRegistrationOtp).not.toHaveBeenCalled();

    const email = 'resend-expired@example.test';
    await AuthService.register({ name: 'Test Account', email, password });
    now += REGISTRATION_OTP_SECONDS * 1000 + 1;
    await expect(AuthService.resendRegistration({ email })).resolves.toBeUndefined();
    expect(mocks.sendRegistrationOtp).toHaveBeenCalledTimes(1);

    await AuthService.register({ name: 'Test Account', email, password });
    expect(mocks.sendRegistrationOtp).toHaveBeenCalledTimes(2);
  });

  it('cleans up only the failed request pending registration on email delivery failure', async () => {
    const email = 'smtp-fail@example.test';
    mocks.sendRegistrationOtp.mockRejectedValueOnce(new Error('SMTP unavailable'));
    await expect(
      AuthService.register({ name: 'Test Account', email, password }),
    ).rejects.toThrow('SMTP unavailable');
    expect(live(pendingKey(email))).toBeUndefined();

    // A newer registration created before stale cleanup must survive it.
    now += REGISTRATION_OTP_RESEND_COOLDOWN_SECONDS * 1000;
    await AuthService.register({ name: 'Test Account', email, password });
    const newerRequestId = live(pendingKey(email))?.fields.requestId ?? '';
    now += REGISTRATION_OTP_RESEND_COOLDOWN_SECONDS * 1000;
    mocks.sendRegistrationOtp.mockImplementationOnce(async () => {
      const entry = live(pendingKey(email));
      if (entry) entry.fields.requestId = 'newer-request';
      throw new Error('SMTP unavailable');
    });
    await expect(AuthService.resendRegistration({ email })).rejects.toThrow('SMTP unavailable');
    expect(live(pendingKey(email))?.fields.requestId).toBe('newer-request');
    expect(newerRequestId).not.toBe('newer-request');
  });

  it('propagates database transaction failures to the global error handler', async () => {
    const email = 'db-fail@example.test';
    await AuthService.register({ name: 'Test Account', email, password });
    const deliveredOtp = lastSentOtp();

    mocks.sessionCreate.mockRejectedValueOnce(new Error('session insert failed'));
    await expect(
      AuthService.verifyRegistration({ email, otp: deliveredOtp }, device),
    ).rejects.toThrow('session insert failed');
    expect(live(pendingKey(email))).toBeUndefined();
  });

  it('propagates duplicate-account database errors to the global error handler', async () => {
    const email = 'duplicate@example.test';
    await AuthService.register({ name: 'Test Account', email, password });
    const deliveredOtp = lastSentOtp();
    mocks.userCreate.mockRejectedValueOnce(new Error('Unique constraint failed'));

    await expect(
      AuthService.verifyRegistration({ email, otp: deliveredOtp }, device),
    ).rejects.toThrow('Unique constraint failed');
    expect(live(pendingKey(email))).toBeUndefined();
  });

  it('prevents concurrent verification from creating duplicate accounts', async () => {
    const email = 'concurrent@example.test';
    await AuthService.register({ name: 'Test Account', email, password });
    const deliveredOtp = lastSentOtp();

    const [first, second] = await Promise.allSettled([
      AuthService.verifyRegistration({ email, otp: deliveredOtp }, device),
      AuthService.verifyRegistration({ email, otp: deliveredOtp }, device),
    ]);

    expect([first.status, second.status].filter((status) => status === 'fulfilled')).toHaveLength(1);
    expect([first.status, second.status].filter((status) => status === 'rejected')).toHaveLength(1);
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.userCreate).toHaveBeenCalledTimes(1);
    expect(live(pendingKey(email))).toBeUndefined();
  });

  it('keeps normal login independent of registration OTP', async () => {
    const passwordHash = await bcrypt.hash(password, 12);
    mocks.userFindUnique.mockResolvedValue({
      id: userId,
      email: 'existing@example.test',
      passwordHash,
      status: 'ACTIVE',
      deletedAt: null,
    });

    const tokens = await AuthService.login({ email: 'existing@example.test', password }, device);

    expect(tokens.refreshToken).toMatch(new RegExp(`^${sessionId}\\.`));
    expect(mocks.sendRegistrationOtp).not.toHaveBeenCalled();
    expect(mocks.hgetall).not.toHaveBeenCalled();
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
  });
});

describe('refresh-token rotation', () => {
  const secret = 'old-refresh-secret';

  beforeEach(() => {
    mocks.sessionFindUnique.mockResolvedValue(activeSession(hash(secret)));
    mocks.userFindUnique.mockResolvedValue({ id: userId, status: 'ACTIVE', deletedAt: null });
  });

  describe('business membership authorization', () => {
    const auth: IAuthUser = {
      userId,
      sessionId,
      name: 'Multi-business user',
      email: 'multi@example.test',
      memberships: [
        {
          id: 'first-member',
          businessId: 'business-one',
          role: 'STAFF',
          branchIds: ['assigned-branch'],
        },
        {
          id: 'second-member',
          businessId: 'business-two',
          role: 'MANAGER',
          branchIds: [],
        },
      ],
    };

    it('selects the requested business membership, lets managers cross branches, and restricts staff', () => {
      expect(requireMember(auth, ['MANAGER'], 'business-two', 'unassigned-branch').id).toBe(
        'second-member',
      );
      expect(requireMember(auth, ['STAFF'], 'business-one', 'assigned-branch').id).toBe(
        'first-member',
      );
      expect(() => requireMember(auth, ['STAFF'], 'business-one', 'other-branch')).toThrow();
      expect(() => requireMember(auth, ['ADMIN'], 'business-one')).toThrow();
    });
  });

  it('rotates once without extending the fixed session expiry', async () => {
    const expiry = new Date(Date.now() + REFRESH_SECONDS * 1000);
    mocks.sessionFindUnique.mockResolvedValue(activeSession(hash(secret), expiry));

    const result = await AuthService.refresh(`${sessionId}.${secret}`);

    expect(result.refreshToken).toMatch(new RegExp(`^${sessionId}\\.`));
    const rotation = mocks.sessionUpdateMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    };
    expect(rotation.where.expiresAt).toEqual({ gt: expect.any(Date) });
    expect(rotation.data).not.toHaveProperty('expiresAt');
    expect(mocks.redisSet).toHaveBeenCalledWith(
      `auth:refresh-grace:${sessionId}`,
      hash(secret),
      'EX',
      REFRESH_GRACE_SECONDS,
    );
  });

  it('returns a retryable conflict for a concurrent request without revoking the session', async () => {
    mocks.redisSet.mockResolvedValueOnce('OK').mockResolvedValueOnce(null);

    const [first, second] = await Promise.allSettled([
      AuthService.refresh(`${sessionId}.${secret}`),
      AuthService.refresh(`${sessionId}.${secret}`),
    ]);

    expect(first.status).toBe('fulfilled');
    expect(second.status).toBe('rejected');
    if (second.status === 'rejected') expect(second.reason).toMatchObject({ code: 409 });
    expect(mocks.sessionUpdateMany).toHaveBeenCalledTimes(1);
    expect(mocks.sessionUpdateMany.mock.calls[0]?.[0]).not.toMatchObject({
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('does not revoke a token reused within the grace period, but revokes it afterward', async () => {
    mocks.sessionFindUnique.mockResolvedValue(activeSession(hash('new-refresh-secret')));
    mocks.redisGet.mockResolvedValueOnce(hash(secret));

    await expect(AuthService.refresh(`${sessionId}.${secret}`)).rejects.toMatchObject({ code: 409 });
    expect(mocks.sessionUpdateMany).not.toHaveBeenCalled();

    mocks.redisGet.mockResolvedValueOnce(null);
    await expect(AuthService.refresh(`${sessionId}.${secret}`)).rejects.toMatchObject({ code: 401 });
    expect(mocks.sessionUpdateMany).toHaveBeenCalledWith({
      where: { id: sessionId, tokenHash: hash('new-refresh-secret'), revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('rejects locked, revoked, and expired sessions without rotating them', async () => {
    mocks.redisSet.mockResolvedValueOnce(null);
    await expect(AuthService.refresh(`${sessionId}.${secret}`)).rejects.toMatchObject({ code: 409 });
    expect(mocks.sessionFindUnique).not.toHaveBeenCalled();

    mocks.redisSet.mockResolvedValue('OK');
    mocks.sessionFindUnique.mockResolvedValueOnce({
      ...activeSession(hash(secret)),
      revokedAt: new Date(),
    });
    await expect(AuthService.refresh(`${sessionId}.${secret}`)).rejects.toMatchObject({ code: 401 });
    mocks.sessionFindUnique.mockResolvedValueOnce(
      activeSession(hash(secret), new Date(Date.now() - 1000)),
    );
    await expect(AuthService.refresh(`${sessionId}.${secret}`)).rejects.toMatchObject({ code: 401 });
    expect(mocks.sessionUpdateMany).not.toHaveBeenCalled();
  });
});
