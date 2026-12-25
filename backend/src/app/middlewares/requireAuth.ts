import type { RequestHandler } from 'express';
import httpStatus from 'http-status';
import { z } from 'zod';
import AppError from '../utils/appError';
import { catchAsync } from '../utils/catchAsync';
import { loadAuth } from './auth';

export const requireAuth: RequestHandler = catchAsync(async (req, res, next) => {
    const requestedBusinessId = req.params.businessId;
    if (typeof requestedBusinessId === 'string' && !z.uuid().safeParse(requestedBusinessId).success) {
        throw new AppError(httpStatus.BAD_REQUEST, 'Business ID must be a valid UUID');
    }
    const auth = await loadAuth(
        req.cookies?.accessToken ?? '',
        typeof requestedBusinessId === 'string' ? requestedBusinessId : undefined,
    );
    req.auth = auth;
    res.locals.userId = auth.userId;
    next();
});
