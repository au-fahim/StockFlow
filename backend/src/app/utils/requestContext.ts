import type { Response } from 'express';
import httpStatus from 'http-status';
import AppError from './appError';

export const getAuthenticatedUserId = (res: Response) => {
    const userId = res.locals.userId;
    if (typeof userId !== 'string') {
        throw new AppError(httpStatus.UNAUTHORIZED, 'Authentication required');
    }
    return userId;
};

export const getActiveBusinessMemberId = (res: Response) => {
    const memberId = res.locals.businessMemberId;
    if (typeof memberId !== 'string') {
        throw new AppError(httpStatus.FORBIDDEN, 'Active business membership required');
    }
    return memberId;
};
