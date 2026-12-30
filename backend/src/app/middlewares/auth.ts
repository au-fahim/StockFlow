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
  memberships: {
    id: string;
    businessId: string;
    role: MembershipRole;
    branchIds: string[];
  }[];
}

export interface IBusinessMemberContext {
  id: string;
  businessId: string;
  role: MembershipRole;
}

declare global {
  namespace Express {
    interface Request {
      auth?: IAuthUser;
      businessMember?: IBusinessMemberContext;
    }
  }
}

const unauthenticated = () => new AppError(status.UNAUTHORIZED, 'Please sign in');

export async function loadAuth(token: string): Promise<IAuthUser> {
  let payload: { sub: string; sid: string };
  try {
    const decoded = jwt.verify(token, config.jwt_access_secret, { algorithms: ['HS256'] });
    if (
      typeof decoded === 'string' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.sid !== 'string'
    ) {
      throw unauthenticated();
    }
    payload = { sub: decoded.sub, sid: decoded.sid };
  } catch {
    throw unauthenticated();
  }
  const now = new Date();
  const [user, session] = await Promise.all([
    prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        memberships: {
          where: { status: 'ACTIVE' },
          include: {
            assignments: { where: { status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] } },
            suspendedMemberships: { where: { status: 'ACTIVE', startsAt: { lte: now }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { branchId: true } },
          },
        },
      },
    }),
    prisma.session.findUnique({ where: { id: payload.sid } }),
  ]);
  if (user?.status !== 'ACTIVE' || user.deletedAt || session?.userId !== user.id) {
    throw unauthenticated();
  }
  if (session.revokedAt || session.expiresAt <= new Date()) throw unauthenticated();
  // Google sign-in is for customers. Someone who joins a team later must sign in with a password.
  if (session.signInMethod === 'GOOGLE' && user.memberships.length) throw unauthenticated();
  const memberships = user.memberships.map((member) => ({
    id: member.id,
    businessId: member.businessId,
    role: member.role,
    branchIds: member.assignments
      .filter((assignment) => !member.suspendedMemberships.some((suspension) => suspension.branchId === null || suspension.branchId === assignment.branchId))
      .map((assignment) => assignment.branchId),
  }));
  return { userId: user.id, sessionId: session.id, name: user.name, email: user.email, memberships };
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

export function currentBusinessMember(req: Request) {
  if (!req.businessMember) {
    throw new AppError(status.FORBIDDEN, 'Business membership required');
  }
  return req.businessMember;
}

/** Admins have business-wide scope; Managers and Staff need an active branch assignment. */
export function requireMember(
  auth: IAuthUser,
  roles: MembershipRole[],
  businessId: string,
  branchId?: string,
) {
  const member = auth.memberships.find(
    (candidate) => candidate.businessId === businessId && roles.includes(candidate.role),
  );
  if (!member) {
    throw new AppError(status.FORBIDDEN, 'Not allowed');
  }
  if (branchId && member.role !== 'ADMIN' && !member.branchIds.includes(branchId)) {
    throw new AppError(status.FORBIDDEN, 'Not allowed for this branch');
  }
  return member;
}
