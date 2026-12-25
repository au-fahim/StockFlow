import { createHmac, randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import status from 'http-status';
import jwt from 'jsonwebtoken';
import config from '../../config';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { storeBusiness } from '../../utils/store';
import type {
  IDevice,
  TChangePasswordPayload,
  TLoginPayload,
  TRegisterPayload,
} from './auth.interface';

export const ACCESS_SECONDS = 15 * 60;
export const REFRESH_SECONDS = 7 * 24 * 60 * 60;

const hash = (value: string) =>
  createHmac('sha256', config.jwt_refresh_secret).update(value).digest('hex');
const unauthenticated = () => new AppError(status.UNAUTHORIZED, 'Please sign in');

export const signAccess = (userId: string, sessionId: string, seconds = ACCESS_SECONDS) =>
  jwt.sign({ sub: userId, sid: sessionId }, config.jwt_access_secret, {
    expiresIn: seconds,
    algorithm: 'HS256',
  });

async function startSession(userId: string, device: IDevice) {
  const secret = randomBytes(32).toString('hex');
  const session = await prisma.session.create({
    data: {
      userId,
      tokenHash: hash(secret),
      userAgent: device.userAgent.slice(0, 200),
      ipAddress: device.ipAddress,
      expiresAt: new Date(Date.now() + REFRESH_SECONDS * 1000),
    },
  });
  return { accessToken: signAccess(userId, session.id), refreshToken: `${session.id}.${secret}` };
}

const register = async (payload: TRegisterPayload, device: IDevice) => {
  if (await prisma.user.findUnique({ where: { email: payload.email } })) {
    throw new AppError(status.CONFLICT, 'This email is already registered');
  }
  const business = await storeBusiness();
  const passwordHash = await bcrypt.hash(payload.password, 12);
  const user = await prisma.user.create({
    data: {
      name: payload.name,
      email: payload.email,
      phone: payload.phone ?? null,
      passwordHash,
      status: 'ACTIVE',
      customers: {
        create: { businessId: business.id, name: payload.name, phone: payload.phone ?? null },
      },
    },
  });
  return startSession(user.id, device);
};

const login = async (payload: TLoginPayload, device: IDevice) => {
  const user = await prisma.user.findUnique({ where: { email: payload.email } });
  const valid = user && (await bcrypt.compare(payload.password, user.passwordHash));
  if (!user || !valid) throw new AppError(status.UNAUTHORIZED, 'Wrong email or password');
  if (user.status !== 'ACTIVE') throw new AppError(status.FORBIDDEN, 'This account is not active');
  return startSession(user.id, device);
};

const refresh = async (token: string) => {
  const [id, secret] = token.split('.');
  if (!id || !secret || !/^[0-9a-f-]{36}$/.test(id)) throw unauthenticated();
  const session = await prisma.session.findUnique({ where: { id } });
  if (!session || session.revokedAt || session.expiresAt < new Date()) throw unauthenticated();
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (user?.status !== 'ACTIVE') throw unauthenticated();

  const next = randomBytes(32).toString('hex');
  const rotated = await prisma.session.updateMany({
    where: { id, tokenHash: hash(secret), revokedAt: null },
    data: { tokenHash: hash(next), lastUsedAt: new Date() },
  });
  if (!rotated.count) {
    // An already used refresh token came back: end the session.
    await prisma.session.update({ where: { id }, data: { revokedAt: new Date() } });
    throw unauthenticated();
  }
  return { accessToken: signAccess(user.id, id), refreshToken: `${id}.${next}` };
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

const changePassword = async (
  userId: string,
  sessionId: string,
  payload: TChangePasswordPayload,
) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(payload.currentPassword, user.passwordHash))) {
    throw new AppError(status.FORBIDDEN, 'Current password is wrong');
  }
  const passwordHash = await bcrypt.hash(payload.newPassword, 12);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.updateMany({
      where: { userId, id: { not: sessionId }, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);
};

export const AuthService = {
  register,
  login,
  refresh,
  logout,
  listSessions,
  endSession,
  changePassword,
};
