import type { RequestHandler } from 'express';
import httpStatus from 'http-status';
import type { MembershipRole } from '../../generated/prisma/client';
import { prisma } from '../lib/prisma';
import AppError from '../utils/appError';
import { catchAsync } from '../utils/catchAsync';
import { currentUser } from './auth';
import { businessIdSchema, branchIdSchema } from '../modules/branches/branch.validation';

declare global {
    namespace Express {
        interface Request {
            branch?: { id: string; businessId: string; status: 'ACTIVE' | 'INACTIVE' };
        }
    }
}

export const requireBranchAccess = (...roles: MembershipRole[]): RequestHandler => catchAsync(async (req, _res, next) => {
    const businessId = businessIdSchema.parse(req.params.businessId);
    const branchId = branchIdSchema.parse(req.params.branchId);
    const user = currentUser(req);
    const member = await prisma.businessMember.findFirst({
        where: { businessId, userId: user.userId, status: 'ACTIVE', ...(roles.length ? { role: { in: roles } } : {}) },
        select: { id: true, businessId: true, role: true },
    });
    if (!member) throw new AppError(httpStatus.FORBIDDEN, 'Active business membership required');

    const branch = await prisma.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null } });
    if (!branch) throw new AppError(httpStatus.NOT_FOUND, 'Branch not found');
    if (member.role !== 'ADMIN') {
        if (branch.status !== 'ACTIVE') throw new AppError(httpStatus.FORBIDDEN, 'Branch is not active');
        const now = new Date();
        const assignment = await prisma.branchAssignment.findFirst({
            where: { businessId, branchId, businessMemberId: member.id, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] },
            select: { id: true },
        });
        if (!assignment) throw new AppError(httpStatus.FORBIDDEN, 'Active branch assignment required');
        const suspended = await prisma.membershipSuspension.findFirst({
            where: { businessMemberId: member.id, status: 'ACTIVE', startsAt: { lte: now }, OR: [{ branchId: null }, { branchId }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
            select: { id: true },
        });
        if (suspended) throw new AppError(httpStatus.FORBIDDEN, 'Membership is suspended for this branch');
    }
    req.businessMember = member;
    req.branch = { id: branch.id, businessId: branch.businessId, status: branch.status };
    next();
});

export const requireBranchManagerOrAdmin: RequestHandler = catchAsync(async (req, _res, next) => {
    if (req.businessMember?.role === 'STAFF') throw new AppError(httpStatus.FORBIDDEN, 'Manager or Admin access required');
    next();
});
