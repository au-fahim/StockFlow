import httpStatus from 'http-status';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { BusinessService } from './business.service';
import {
  businessIdSchema,
  businessMemberListQuerySchema,
  memberIdSchema,
  suspensionSchema,
} from './business.validation';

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

const createMember = catchAsync(async (req, res) => {
  const businessId = businessIdSchema.parse(req.params.businessId);
  const result = await BusinessService.createMember(
    businessId,
    req.body,
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );

  send(res, {
    status: httpStatus.CREATED,
    message: 'Business member created successfully',
    data: result,
  });
});

const listMembers = catchAsync(async (req, res) => {
  const result = await BusinessService.listMembers(
    businessIdSchema.parse(req.params.businessId),
    businessMemberListQuerySchema.parse(req.query),
  );
  send(res, { message: 'Business members retrieved successfully', data: result });
});

const getMember = catchAsync(async (req, res) => {
  send(res, {
    message: 'Business member retrieved successfully',
    data: await BusinessService.getMember(
      businessIdSchema.parse(req.params.businessId),
      memberIdSchema.parse(req.params.memberId),
    ),
  });
});

const updateAdmin = catchAsync(async (req, res) => {
  const result = await BusinessService.changeAdminRole(
    businessIdSchema.parse(req.params.businessId),
    memberIdSchema.parse(req.params.memberId),
    req.body,
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );
  send(res, { message: 'Business membership updated successfully', data: result });
});

const suspendAdmin = catchAsync(async (req, res) => {
  const payload = suspensionSchema.parse(req.body);
  const result = await BusinessService.suspendAdmin(
    businessIdSchema.parse(req.params.businessId),
    memberIdSchema.parse(req.params.memberId),
    payload.reason,
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );
  send(res, { message: 'Business admin suspended successfully', data: result });
});

const reactivateAdmin = catchAsync(async (req, res) => {
  const result = await BusinessService.reactivateAdmin(
    businessIdSchema.parse(req.params.businessId),
    memberIdSchema.parse(req.params.memberId),
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );
  send(res, { message: 'Business admin reactivated successfully', data: result });
});

const deactivateAdmin = catchAsync(async (req, res) => {
  const result = await BusinessService.deactivateAdmin(
    businessIdSchema.parse(req.params.businessId),
    memberIdSchema.parse(req.params.memberId),
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );
  send(res, { message: 'Business admin deactivated successfully', data: result });
});

const removeAdmin = catchAsync(async (req, res) => {
  const result = await BusinessService.removeAdmin(
    businessIdSchema.parse(req.params.businessId),
    memberIdSchema.parse(req.params.memberId),
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );
  send(res, { message: 'Business admin removed successfully', data: result });
});

export const BusinessController = {
  getBusiness,
  updateBusiness,
  addAdmin,
  createMember,
  listMembers,
  getMember,
  updateAdmin,
  suspendAdmin,
  reactivateAdmin,
  deactivateAdmin,
  removeAdmin,
};
