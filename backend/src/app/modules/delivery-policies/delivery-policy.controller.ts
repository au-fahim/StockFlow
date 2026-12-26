import type { Request } from 'express';
import { currentBusinessMember } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { DeliveryPolicyService } from './delivery-policy.service';
import { businessIdSchema, branchIdSchema, createDeliveryPolicySchema, deliveryPolicyIdSchema, updateDeliveryPolicySchema } from './delivery-policy.validation';

const businessId = (req: Request) => businessIdSchema.parse(req.params.businessId);
const branchId = (req: Request) => branchIdSchema.parse(req.params.branchId);
const policyId = (req: Request) => deliveryPolicyIdSchema.parse(req.params.policyId);
const member = (req: Request) => currentBusinessMember(req);

const listBusinessPolicies = catchAsync(async (req, res) => send(res, { message: 'Delivery policies retrieved successfully', data: await DeliveryPolicyService.listBusinessPolicies(businessId(req)) }));
const createBusinessPolicy = catchAsync(async (req, res) => {
  const actor = member(req);
  send(res, { message: 'Delivery policy created successfully', data: await DeliveryPolicyService.createPolicy(businessId(req), actor.id, actor.role, createDeliveryPolicySchema.parse(req.body)) });
});
const updateBusinessPolicy = catchAsync(async (req, res) => {
  const actor = member(req);
  send(res, { message: 'Delivery policy updated successfully', data: await DeliveryPolicyService.updatePolicy(businessId(req), policyId(req), actor.id, actor.role, updateDeliveryPolicySchema.parse(req.body)) });
});
const deactivateBusinessPolicy = catchAsync(async (req, res) => {
  const actor = member(req);
  send(res, { message: 'Delivery policy deactivated successfully', data: await DeliveryPolicyService.deactivatePolicy(businessId(req), policyId(req), actor.id, actor.role) });
});

const listBranchPolicies = catchAsync(async (req, res) => send(res, { message: 'Branch delivery policies retrieved successfully', data: await DeliveryPolicyService.listBranchPolicies(businessId(req), branchId(req)) }));
const createBranchPolicy = catchAsync(async (req, res) => {
  const actor = member(req);
  send(res, { message: 'Branch delivery policy created successfully', data: await DeliveryPolicyService.createPolicy(businessId(req), actor.id, actor.role, createDeliveryPolicySchema.parse(req.body), branchId(req)) });
});
const updateBranchPolicy = catchAsync(async (req, res) => {
  const actor = member(req);
  send(res, { message: 'Branch delivery policy updated successfully', data: await DeliveryPolicyService.updatePolicy(businessId(req), policyId(req), actor.id, actor.role, updateDeliveryPolicySchema.parse(req.body), branchId(req)) });
});
const deactivateBranchPolicy = catchAsync(async (req, res) => {
  const actor = member(req);
  send(res, { message: 'Branch delivery policy deactivated successfully', data: await DeliveryPolicyService.deactivatePolicy(businessId(req), policyId(req), actor.id, actor.role, branchId(req)) });
});

export const DeliveryPolicyController = { listBusinessPolicies, createBusinessPolicy, updateBusinessPolicy, deactivateBusinessPolicy, listBranchPolicies, createBranchPolicy, updateBranchPolicy, deactivateBranchPolicy };
