import { Router } from 'express';
import { BusinessController } from './business.controller';
import validateRequest from '../../middlewares/validateRequest';
import {
    createBusinessSchema,
    updateBusinessSchema,
} from './business.validation';

const router = Router();

router.get('/:businessId', BusinessController.getBusiness);
router.post(
    '/',
    validateRequest(createBusinessSchema),
    BusinessController.createBusiness,
);
router.patch(
    '/:businessId',
    validateRequest(updateBusinessSchema),
    BusinessController.updateBusiness,
);

export const BusinessRoutes = router;
