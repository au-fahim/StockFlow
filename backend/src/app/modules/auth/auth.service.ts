import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcrypt';
import status from 'http-status';
import jwt from 'jsonwebtoken';
import config from '../../config';
import { prisma } from '../../lib/prisma';
import { redis } from '../../lib/redis';
import AppError from '../../utils/appError';
import { sendPasswordResetOtp, sendRegistrationOtp } from '../../utils/mailer';
import { storeBusiness } from '../../utils/store';
import type { Prisma, SignInMethod } from '../../../generated/prisma/client';
import type {
  IDevice,
  TAuthTokens,
  TChangePasswordPayload,
  TForgotPasswordPayload,
  TLoginPayload,
  TPendingPasswordReset,
  TPendingRegistration,
  TRegisterPayload,
  TResendRegistrationPayload,
  TResetPasswordPayload,
  TVerifyRegistrationPayload,
} from './auth.interface';
import { pendingPasswordResetSchema, pendingRegistrationSchema } from './auth.validation';

export const ACCESS_SECONDS = 15 * 60;
export const REFRESH_SECONDS = 7 * 24 * 60 * 60;
export const REGISTRATION_OTP_SECONDS = 5 * 60;
export const REGISTRATION_OTP_MAX_ATTEMPTS = 5;
export const REGISTRATION_OTP_RESEND_COOLDOWN_SECONDS = 60;
export const REFRESH_GRACE_SECONDS = 30;

const REFRESH_LOCK_MS = 15_000;

const hash = (value: string) => createHmac('sha256', config.jwt_refresh_secret).update(value).digest('hex');

const otpSecret = createHmac('sha256', config.jwt_refresh_secret)
  .update('stockflow:registration-hmac-key:v1')
  .digest();

const otpHash = (email: string, otp: string) =>
  createHmac('sha256', otpSecret).update(`registration-otp:v1:${email}:${otp}`).digest('hex');

const resetOtpSecret = createHmac('sha256', config.jwt_refresh_secret)
  .update('stockflow:password-reset-hmac-key:v1')
  .digest();

const resetOtpHash = (email: string, otp: string) =>
  createHmac('sha256', resetOtpSecret).update(`password-reset-otp:v1:${email}:${otp}`).digest('hex');

const passwordResetKey = (email: string) => `pending-password-reset:${email}`;

const generateOtp = () => randomInt(0, 1_000_000).toString().padStart(6, '0');

const equalHex = (a: string, b: string) => {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && timingSafeEqual(left, right);
};
const unauthenticated = () => new AppError(status.UNAUTHORIZED, 'Please sign in');

export const signAccess = (userId: string, sessionId: string, seconds = ACCESS_SECONDS) =>
  jwt.sign({ sub: userId, sid: sessionId }, config.jwt_access_secret, {
    expiresIn: seconds,
    algorithm: 'HS256',
  });

export async function startSession(
  tx: Prisma.TransactionClient,
  userId: string,
  device: IDevice,
  signInMethod: SignInMethod = 'PASSWORD',
): Promise<TAuthTokens> {
  const secret = randomBytes(32).toString('hex');
  const session = await tx.session.create({
    data: {
      userId,
      signInMethod,
      tokenHash: hash(secret),
      userAgent: device.userAgent.slice(0, 200),
      ipAddress: device.ipAddress,
      expiresAt: new Date(Date.now() + REFRESH_SECONDS * 1000),
    },
  });
  return { accessToken: signAccess(userId, session.id), refreshToken: `${session.id}.${secret}` };
}

/** Deletes a key only if its current value (or hash field) still belongs to this request. */
const deleteIfOwned = async (key: string, owner: string, field?: string) => {
  await redis.watch(key);
  const current = field ? await redis.hget(key, field) : await redis.get(key);
  if (current === owner) await redis.multi().del(key).exec();
  else await redis.unwatch();
};

/** Stores the pending code in Redis and emails it, clearing the entry if delivery fails. */
const issueCode = async (
  key: string,
  email: string,
  otp: string,
  requestId: string,
  fields: Record<string, string | number>,
  send: (email: string, otp: string) => Promise<void> = sendRegistrationOtp,
) => {
  await redis.multi().hset(key, fields).expire(key, REGISTRATION_OTP_SECONDS).exec();
  try {
    await send(email, otp);
  } catch (error) {
    await deleteIfOwned(key, requestId, 'requestId');
    throw error;
  }
};

const readCooldown = async (key: string) => {
  const existing = await redis.hgetall(key);
  const cooling =
    Date.now() - Number(existing.lastSentAt ?? 0) < REGISTRATION_OTP_RESEND_COOLDOWN_SECONDS * 1000;
  return { existing, cooling };
};

const assertCooldown = async (key: string) => {
  const { existing, cooling } = await readCooldown(key);
  if (cooling) throw new AppError(status.TOO_MANY_REQUESTS, 'Please wait before requesting another code');
  return existing;
};

const register = async (payload: TRegisterPayload) => {
  const email = payload.email.trim().toLowerCase();
  // Stay silent for existing accounts so the endpoint cannot reveal registered addresses.
  if (await prisma.user.findUnique({ where: { email } })) return;

  const key = `pending-registration:${email}`;
  await assertCooldown(key);

  const otp = generateOtp();
  const requestId = randomUUID();
  const record: TPendingRegistration = {
    name: payload.name,
    email,
    phone: payload.phone ?? '',
    passwordHash: await bcrypt.hash(payload.password, 12),
    otpHash: otpHash(email, otp),
    attempts: 0,
    lastSentAt: Date.now(),
    requestId,
  };
  await issueCode(key, email, otp, requestId, record);
};

const resendRegistration = async (payload: TResendRegistrationPayload) => {
  const email = payload.email.trim().toLowerCase();
  const key = `pending-registration:${email}`;
  const existing = await assertCooldown(key);
  if (!existing.otpHash) return;

  const otp = generateOtp();
  const requestId = randomUUID();
  await issueCode(key, email, otp, requestId, {
    otpHash: otpHash(email, otp),
    attempts: 0,
    lastSentAt: Date.now(),
    requestId,
  });
};

const verifyRegistration = async (payload: TVerifyRegistrationPayload, device: IDevice) => {
  const email = payload.email.trim().toLowerCase();
  const key = `pending-registration:${email}`;
  const stored = await redis.hgetall(key);
  if (!stored.otpHash) {
    throw new AppError(status.BAD_REQUEST, 'Verification code is invalid or expired');
  }

  const pending = pendingRegistrationSchema.parse(stored);
  if (pending.attempts >= REGISTRATION_OTP_MAX_ATTEMPTS) {
    throw new AppError(status.TOO_MANY_REQUESTS, 'Too many incorrect verification codes');
  }
  if (!equalHex(pending.otpHash, otpHash(email, payload.otp))) {
    const attempts = await redis.hincrby(key, 'attempts', 1);
    if (attempts >= REGISTRATION_OTP_MAX_ATTEMPTS) {
      throw new AppError(status.TOO_MANY_REQUESTS, 'Too many incorrect verification codes');
    }
    throw new AppError(status.BAD_REQUEST, 'Verification code is incorrect');
  }

  // Plain DEL is atomic: only one of two concurrent valid verifications gets 1.
  if ((await redis.del(key)) !== 1) {
    throw new AppError(status.BAD_REQUEST, 'Verification code is invalid or expired');
  }

  const business = await storeBusiness();
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: pending.name,
        email,
        phone: pending.phone || null,
        passwordHash: pending.passwordHash,
        status: 'ACTIVE',
        customers: {
          create: {
            businessId: business.id,
            name: pending.name,
            phone: pending.phone || null,
          },
        },
      },
    });
    return startSession(tx, user.id, device);
  });
};

const login = async (payload: TLoginPayload, device: IDevice) => {
  const user = await prisma.user.findUnique({ where: { email: payload.email.toLowerCase() } });
  const valid = user?.passwordHash && (await bcrypt.compare(payload.password, user.passwordHash));
  if (!user || user.deletedAt || !valid) {
    throw new AppError(status.UNAUTHORIZED, 'Wrong email or password');
  }
  if (user.status !== 'ACTIVE') throw new AppError(status.FORBIDDEN, 'This account is not active');
  return prisma.$transaction((tx) => startSession(tx, user.id, device));
};

const refresh = async (token: string) => {
  const [id, secret] = token.split('.');
  if (!id || !secret || !/^[0-9a-f-]{36}$/.test(id)) throw unauthenticated();
  const lockKey = `auth:refresh-lock:${id}`;
  const graceKey = `auth:refresh-grace:${id}`;
  const lockId = randomUUID();
  if ((await redis.set(lockKey, lockId, 'PX', REFRESH_LOCK_MS, 'NX')) !== 'OK') {
    throw new AppError(status.CONFLICT, 'Refresh is already in progress; retry shortly');
  }

  try {
    const session = await prisma.session.findUnique({ where: { id } });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) throw unauthenticated();
    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (user?.status !== 'ACTIVE' || user.deletedAt) throw unauthenticated();

    const presentedHash = hash(secret);
    if (!equalHex(session.tokenHash, presentedHash)) {
      const graceHash = await redis.get(graceKey);
      if (graceHash && equalHex(graceHash, presentedHash)) {
        throw new AppError(
          status.CONFLICT,
          'Refresh token was recently rotated; retry with the latest session cookie',
        );
      }
      await prisma.session.updateMany({
        where: { id, tokenHash: session.tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw unauthenticated();
    }

    const next = randomBytes(32).toString('hex');
    await redis.set(graceKey, presentedHash, 'EX', REFRESH_GRACE_SECONDS);
    const rotated = await prisma.session.updateMany({
      where: {
        id,
        tokenHash: presentedHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { tokenHash: hash(next), lastUsedAt: new Date() },
    });
    if (!rotated.count) {
      const latest = await prisma.session.findUnique({ where: { id } });
      if (latest && !latest.revokedAt && latest.expiresAt > new Date()) {
        const latestGraceHash = await redis.get(graceKey);
        if (
          !equalHex(latest.tokenHash, presentedHash) &&
          latestGraceHash &&
          equalHex(latestGraceHash, presentedHash)
        ) {
          throw new AppError(
            status.CONFLICT,
            'Refresh token was recently rotated; retry with the latest session cookie',
          );
        }
        if (!equalHex(latest.tokenHash, presentedHash)) {
          await prisma.session.updateMany({
            where: { id, tokenHash: latest.tokenHash, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      }
      throw unauthenticated();
    }
    return { accessToken: signAccess(user.id, id), refreshToken: `${id}.${next}` };
  } finally {
    await deleteIfOwned(lockKey, lockId);
  }
};

const logout = async (token: string) => {
  const [id, secret] = token.split('.');
  if (!id || !secret || !/^[0-9a-f-]{36}$/.test(id)) return;
  await prisma.session.updateMany({
    where: { id, tokenHash: hash(secret) },
    data: { revokedAt: new Date() },
  });
};

const listSessions = async (userId: string, currentId: string) => {
  const sessions = await prisma.session.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { lastUsedAt: 'desc' },
  });
  return sessions.map((s) => ({
    id: s.id,
    userAgent: s.userAgent,
    ipAddress: s.ipAddress,
    lastUsedAt: s.lastUsedAt,
    current: s.id === currentId,
  }));
};

const endSession = async (userId: string, sessionId: string) => {
  const result = await prisma.session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  if (!result.count) throw new AppError(status.NOT_FOUND, 'Session not found');
};

/** Updates the password hash and revokes active sessions, optionally keeping one session alive. */
const updatePassword = async (userId: string, newPassword: string, currentSessionId?: string) => {
  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    }),
  ]);
};

const changePassword = async (
  userId: string,
  sessionId: string,
  payload: TChangePasswordPayload,
) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.passwordHash) {
    throw new AppError(status.CONFLICT, 'This account has no password yet. Sign out and use “Forgot your password?” to create one');
  }
  if (!(await bcrypt.compare(payload.currentPassword, user.passwordHash))) {
    throw new AppError(status.FORBIDDEN, 'Current password is wrong');
  }
  await updatePassword(userId, payload.newPassword, sessionId);
};

const forgotPassword = async (payload: TForgotPasswordPayload) => {
  const email = payload.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  // Generic response for unknown/deleted/inactive accounts to avoid disclosing registered addresses.
  if (!user || user.deletedAt || user.status !== 'ACTIVE') return;

  const key = passwordResetKey(email);
  // Stay silent during cooldown so the response cannot reveal an existing account.
  if ((await readCooldown(key)).cooling) return;

  const otp = generateOtp();
  const requestId = randomUUID();
  const record: TPendingPasswordReset = {
    userId: user.id,
    email,
    otpHash: resetOtpHash(email, otp),
    attempts: 0,
    lastSentAt: Date.now(),
    requestId,
  };
  await issueCode(key, email, otp, requestId, record, sendPasswordResetOtp);
};

const resetPassword = async (payload: TResetPasswordPayload) => {
  const email = payload.email.trim().toLowerCase();
  const key = passwordResetKey(email);
  const stored = await redis.hgetall(key);
  if (!stored.otpHash) {
    throw new AppError(status.BAD_REQUEST, 'Reset code is invalid or expired');
  }

  const pending = pendingPasswordResetSchema.parse(stored);
  if (pending.attempts >= REGISTRATION_OTP_MAX_ATTEMPTS) {
    throw new AppError(status.TOO_MANY_REQUESTS, 'Too many incorrect reset codes');
  }
  if (!equalHex(pending.otpHash, resetOtpHash(email, payload.otp))) {
    const attempts = await redis.hincrby(key, 'attempts', 1);
    if (attempts >= REGISTRATION_OTP_MAX_ATTEMPTS) {
      throw new AppError(status.TOO_MANY_REQUESTS, 'Too many incorrect reset codes');
    }
    throw new AppError(status.BAD_REQUEST, 'Reset code is incorrect');
  }

  // Plain DEL is atomic: only one of two concurrent resets gets 1.
  if ((await redis.del(key)) !== 1) {
    throw new AppError(status.BAD_REQUEST, 'Reset code is invalid or expired');
  }

  await updatePassword(pending.userId, payload.newPassword);
};

export const AuthService = {
  register,
  verifyRegistration,
  resendRegistration,
  forgotPassword,
  resetPassword,
  login,
  refresh,
  logout,
  listSessions,
  endSession,
  changePassword,
};
