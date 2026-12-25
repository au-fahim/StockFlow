import type { RequestHandler } from 'express';
import httpStatus from 'http-status';
import { prisma } from '../lib/prisma';
import { z } from 'zod';
import AppError from '../utils/appError';
import { catchAsync } from '../utils/catchAsync';
import config from '../config';
import { loadAuth } from './auth';

const userIdSchema = z.uuid();

export const requireAuth: RequestHandler = catchAsync(async (req, res, next) => {
    // Signed-in users. The x-user-id header below is only a development shortcut.
    if (req.cookies?.accessToken) {
        req.auth = await loadAuth(req.cookies.accessToken);
        res.locals.userId = req.auth.userId;
        return next();
    }
    if (config.environment !== 'development') {
        throw new AppError(httpStatus.UNAUTHORIZED, 'Authentication required');
    }

    const userId = userIdSchema.safeParse(req.header('x-user-id'));
    if (!userId.success) {
        throw new AppError(httpStatus.UNAUTHORIZED, 'A valid authenticated user is required');
    }

    const user = await prisma.user.findFirst({
        where: { id: userId.data, status: 'ACTIVE', deletedAt: null },
        select: { id: true },
    });
    if (!user) {
        throw new AppError(httpStatus.UNAUTHORIZED, 'No User found');
    }

    res.locals.userId = user.id;
    next();
});
