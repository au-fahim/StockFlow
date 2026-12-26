import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBranchAccess } from '../../middlewares/requireBranchAccess';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import { DeliveryPolicyController } from './delivery-policy.controller';

const businessRouter = Router({ mergeParams: true });
businessRouter.use(requireAuth, requireBusinessRole('ADMIN'));
businessRouter.get('/', DeliveryPolicyController.listBusinessPolicies);
businessRouter.post('/', DeliveryPolicyController.createBusinessPolicy);
businessRouter.patch('/:policyId', DeliveryPolicyController.updateBusinessPolicy);
businessRouter.delete('/:policyId', DeliveryPolicyController.deactivateBusinessPolicy);

const branchRouter = Router({ mergeParams: true });
branchRouter.use(requireAuth, requireBranchAccess('ADMIN', 'MANAGER'));
branchRouter.get('/branches/:branchId/delivery-policies', DeliveryPolicyController.listBranchPolicies);
branchRouter.post('/branches/:branchId/delivery-policies', DeliveryPolicyController.createBranchPolicy);
branchRouter.patch('/branches/:branchId/delivery-policies/:policyId', DeliveryPolicyController.updateBranchPolicy);
branchRouter.delete('/branches/:branchId/delivery-policies/:policyId', DeliveryPolicyController.deactivateBranchPolicy);

export const BusinessDeliveryPolicyRoutes = businessRouter;
export const BranchDeliveryPolicyRoutes = branchRouter;
