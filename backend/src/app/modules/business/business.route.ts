import { Router } from 'express';
import { BusinessController } from './business.controller';
import validateRequest from '../../middlewares/validateRequest';
import {
    addBusinessAdminSchema,
    createBusinessSchema,
    updateBusinessSchema,
} from './business.validation';
import { requireAuth } from '../../middlewares/requireAuth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';

const router = Router();

router.get(
    '/:businessId',
    requireAuth,
    requireBusinessRole("ADMIN", "MANAGER", "STAFF"),
    BusinessController.getBusiness,
);
router.post(
    '/',
    requireAuth,
    validateRequest(createBusinessSchema),
    BusinessController.createBusiness,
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

export const BusinessRoutes = router;
