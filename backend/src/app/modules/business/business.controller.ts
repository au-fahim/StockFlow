import httpStatus from 'http-status';
import { businessIdSchema } from './business.validation';
import { BusinessService } from './business.service';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';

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
        currentUser(req).userId,
        currentBusinessMember(req).id,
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
        currentUser(req).userId,
        currentBusinessMember(req).id,
    );

    send(res, {
        status: httpStatus.CREATED,
        message: 'Business admin added successfully',
        data: result,
    });
});

export const BusinessController = { getBusiness, updateBusiness, addAdmin };
