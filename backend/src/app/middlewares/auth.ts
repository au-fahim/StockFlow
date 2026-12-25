import type { NextFunction, Request, Response } from 'express';
import status from 'http-status';
import jwt from 'jsonwebtoken';
import type { MembershipRole } from '../../generated/prisma/client';
import config from '../config';
import { prisma } from '../lib/prisma';
import AppError from '../utils/appError';

export interface IAuthUser {
  userId: string;
  sessionId: string;
  name: string;
  email: string;
  membership: {
    id: string;
    businessId: string;
    role: MembershipRole;
    branchIds: string[];
  } | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: IAuthUser;
    }
  }
}

const unauthenticated = () => new AppError(status.UNAUTHORIZED, 'Please sign in');

export async function loadAuth(token: string): Promise<IAuthUser> {
  let payload: { sub: string; sid: string };
  try {
    payload = jwt.verify(token, config.jwt_access_secret, { algorithms: ['HS256'] }) as typeof payload;
  } catch {
    throw unauthenticated();
  }
  return loadSession(payload.sub, payload.sid);
}

/** Current access of a session, read from the database. */
export async function loadSession(userId: string, sessionId: string): Promise<IAuthUser> {
  const now = new Date();
  const [user, session] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { status: { not: 'REMOVED' } },
          include: {
            assignments: {
              where: {
                status: 'ACTIVE',
                activeFrom: { lte: now },
                OR: [{ activeTo: null }, { activeTo: { gt: now } }],
              },
            },
          },
        },
      },
    }),
    prisma.session.findUnique({ where: { id: sessionId } }),
  ]);
  if (user?.status !== 'ACTIVE' || session?.userId !== user.id) throw unauthenticated();
  if (session.revokedAt || session.expiresAt < now) throw unauthenticated();
  const member = user.memberships[0];
  // A suspended or deactivated member loses staff access, not their customer account.
  const membership =
    member?.status === 'ACTIVE'
      ? {
          id: member.id,
          businessId: member.businessId,
          role: member.role,
          branchIds: member.assignments.map((a) => a.branchId),
        }
      : null;
  return { userId: user.id, sessionId: session.id, name: user.name, email: user.email, membership };
}

export const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
  loadAuth(req.cookies?.accessToken ?? '')
    .then((auth) => {
      req.auth = auth;
      next();
    })
    .catch(next);
};

/** For routes inside requireAuth: returns the signed-in user. */
export function currentUser(req: Request) {
  if (!req.auth) throw unauthenticated();
  return req.auth;
}

/** Staff guard. Admins are business-wide; managers and staff need the branch assignment. */
export function requireMember(auth: IAuthUser, roles: MembershipRole[], branchId?: string) {
  const member = auth.membership;
  if (!member || !roles.includes(member.role)) {
    throw new AppError(status.FORBIDDEN, 'Not allowed');
  }
  if (branchId && member.role !== 'ADMIN' && !member.branchIds.includes(branchId)) {
    throw new AppError(status.FORBIDDEN, 'Not allowed for this branch');
  }
  return member;
}
