import type { RequestHandler } from 'express';
import httpStatus from 'http-status';
import { prisma } from '../lib/prisma';
import AppError from '../utils/appError';
import { businessIdSchema } from '../modules/business/business.validation';
import { catchAsync } from '../utils/catchAsync';

type BusinessRole = 'ADMIN' | 'MANAGER' | 'STAFF';

export const requireBusinessRole = (...allowedRoles: BusinessRole[]): RequestHandler =>
    catchAsync(async (req, res, next) => {
        const userId = res.locals.userId;
        if (typeof userId !== 'string') {
            throw new AppError(httpStatus.UNAUTHORIZED, 'Authentication required');
        }

        const parsedBusinessId = businessIdSchema.safeParse(req.params.businessId);
        if (!parsedBusinessId.success) {
            throw new AppError(httpStatus.BAD_REQUEST, 'Business ID must be a valid UUID');
        }

        const member = await prisma.businessMember.findFirst({
            where: {
                businessId: parsedBusinessId.data,
                userId,
                status: 'ACTIVE'
            },
            select: { id: true, userId: true, role: true },
        });

        if (!member) {
            throw new AppError(httpStatus.FORBIDDEN, 'No Business Membership found');
        }

        if (!allowedRoles.includes(member.role)) {
            throw new AppError(httpStatus.FORBIDDEN, "You don't have permission to perform this action");
        }

        res.locals.businessMemberId = member.id;
        next();
    });
