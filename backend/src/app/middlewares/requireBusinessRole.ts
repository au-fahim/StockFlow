import type { RequestHandler } from 'express';
import httpStatus from 'http-status';
import type { MembershipRole } from '../../generated/prisma/client';
import { prisma } from '../lib/prisma';
import AppError from '../utils/appError';
import { businessIdSchema } from '../modules/business/business.validation';
import { catchAsync } from '../utils/catchAsync';
import { currentUser } from './auth';

export const requireBusinessRole = (...allowedRoles: MembershipRole[]): RequestHandler =>
    catchAsync(async (req, _res, next) => {
        const parsedBusinessId = businessIdSchema.safeParse(req.params.businessId);
        if (!parsedBusinessId.success) {
            throw new AppError(httpStatus.BAD_REQUEST, 'Business ID must be a valid UUID');
        }

        const user = currentUser(req);
        const member = await prisma.businessMember.findFirst({
            where: {
                businessId: parsedBusinessId.data,
                userId: user.userId,
                status: 'ACTIVE',
                ...(allowedRoles.length > 0 ? { role: { in: allowedRoles } } : {}),
            },
            select: { id: true, businessId: true, role: true },
        });

        if (!member) {
            throw new AppError(httpStatus.FORBIDDEN, 'Active business membership required');
        }

        req.businessMember = member;
        next();
    });
