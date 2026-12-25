import type { RequestHandler } from 'express';
import httpStatus from 'http-status';
import AppError from '../utils/appError';
import { businessIdSchema } from '../modules/business/business.validation';
import { catchAsync } from '../utils/catchAsync';
import { currentUser } from './auth';

type BusinessRole = 'ADMIN' | 'MANAGER' | 'STAFF';

export const requireBusinessRole = (...allowedRoles: BusinessRole[]): RequestHandler =>
    catchAsync(async (req, res, next) => {
        const auth = currentUser(req);

        const parsedBusinessId = businessIdSchema.safeParse(req.params.businessId);
        if (!parsedBusinessId.success) {
            throw new AppError(httpStatus.BAD_REQUEST, 'Business ID must be a valid UUID');
        }

        const member = auth.membership;

        if (!member || member.businessId !== parsedBusinessId.data) {
            throw new AppError(httpStatus.FORBIDDEN, 'No Business Membership found');
        }

        if (!allowedRoles.includes(member.role)) {
            throw new AppError(httpStatus.FORBIDDEN, "You don't have permission to perform this action");
        }

        const branchId = req.params.branchId;
        if (typeof branchId === 'string' && member.role !== 'ADMIN' && !member.branchIds.includes(branchId)) {
            throw new AppError(httpStatus.FORBIDDEN, 'Not allowed for this branch');
        }

        res.locals.businessMemberId = member.id;
        res.locals.businessId = member.businessId;
        res.locals.businessRole = member.role;
        res.locals.branchIds = member.branchIds;
        next();
    });
