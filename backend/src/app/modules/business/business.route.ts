import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import validateRequest from '../../middlewares/validateRequest';
import { BusinessController } from './business.controller';
import {
  addBusinessAdminSchema,
  createBusinessMemberSchema,
  updateAdminMembershipSchema,
  updateBusinessSchema,
} from './business.validation';

const router = Router();

router.get(
  '/:businessId',
  requireAuth,
  requireBusinessRole('ADMIN', 'MANAGER', 'STAFF'),
  BusinessController.getBusiness,
);
router.patch(
  '/:businessId',
  requireAuth,
  requireBusinessRole('ADMIN'),
  validateRequest(updateBusinessSchema),
  BusinessController.updateBusiness,
);
router.post(
  '/:businessId/admins',
  requireAuth,
  requireBusinessRole('ADMIN'),
  validateRequest(addBusinessAdminSchema),
  BusinessController.addAdmin,
);
router.post(
  '/:businessId/members',
  requireAuth,
  requireBusinessRole('ADMIN'),
  validateRequest(createBusinessMemberSchema),
  BusinessController.createMember,
);
router.get(
  '/:businessId/members',
  requireAuth,
  requireBusinessRole('ADMIN'),
  BusinessController.listMembers,
);
router.get(
  '/:businessId/admins/:memberId',
  requireAuth,
  requireBusinessRole('ADMIN'),
  BusinessController.getMember,
);
router.patch(
  '/:businessId/admins/:memberId',
  requireAuth,
  requireBusinessRole('ADMIN'),
  validateRequest(updateAdminMembershipSchema),
  BusinessController.updateAdmin,
);
router.post(
  '/:businessId/admins/:memberId/suspend',
  requireAuth,
  requireBusinessRole('ADMIN'),
  BusinessController.suspendAdmin,
);
router.post(
  '/:businessId/admins/:memberId/reactivate',
  requireAuth,
  requireBusinessRole('ADMIN'),
  BusinessController.reactivateAdmin,
);
router.post(
  '/:businessId/admins/:memberId/deactivate',
  requireAuth,
  requireBusinessRole('ADMIN'),
  BusinessController.deactivateAdmin,
);
router.delete(
  '/:businessId/admins/:memberId',
  requireAuth,
  requireBusinessRole('ADMIN'),
  BusinessController.removeAdmin,
);

export const BusinessRoutes = router;
