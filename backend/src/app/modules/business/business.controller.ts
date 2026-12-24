import httpStatus from 'http-status';
import { businessIdSchema } from './business.validation';
import { BusinessService } from './business.service';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import AppError from '../../utils/appError';
import type { Response } from 'express';

const authenticatedUserId = (res: Response) => {
    const userId = res.locals.userId;
    if (typeof userId !== 'string') {
        throw new AppError(httpStatus.UNAUTHORIZED, 'Authentication required');
    }
    return userId;
};

const activeMemberId = (res: Response) => {
    const memberId = res.locals.businessMemberId;
    if (typeof memberId !== 'string') {
        throw new AppError(httpStatus.FORBIDDEN, 'Active business membership required');
    }
    return memberId;
};

const createBusiness = catchAsync(async (req, res) => {
    const result = await BusinessService.createBusiness(req.body, authenticatedUserId(res));
    send(res, {
        status: httpStatus.CREATED,
        message: 'Business Created successfully',
        data: result,
    });
});

const getBusiness = catchAsync(async (req, res) => {
    const businessId = businessIdSchema.parse(req.params.businessId);
    const result = await BusinessService.getBusiness(businessId);

    send(res, {
        message: 'Business Retrieved successfully',
        data: result,
    });
});

const updateBusiness = catchAsync(async (req, res) => {
    const businessId = businessIdSchema.parse(req.params.businessId);
    const result = await BusinessService.updateBusiness(
        businessId,
        req.body,
        authenticatedUserId(res),
        activeMemberId(res),
    );

    send(res, {
        message: 'Business Updated successfully',
        data: result,
    });
});

const addAdmin = catchAsync(async (req, res) => {
    const businessId = businessIdSchema.parse(req.params.businessId);
    const result = await BusinessService.addAdmin(
        businessId,
        req.body,
        authenticatedUserId(res),
        activeMemberId(res),
    );

    send(res, {
        status: httpStatus.CREATED,
        message: 'Business admin added successfully',
        data: result,
    });
});

export const BusinessController = { createBusiness, getBusiness, updateBusiness, addAdmin };
