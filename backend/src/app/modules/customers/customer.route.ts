import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { CustomerController } from './customer.controller';
import { addressSchema, updateAddressSchema, updateProfileSchema } from './customer.validation';

const router = Router();
router.use(requireAuth);

router.get('/profile', CustomerController.getProfile);
router.patch('/profile', validateRequest(updateProfileSchema), CustomerController.updateProfile);
router.get('/addresses', CustomerController.listAddresses);
router.post('/addresses', validateRequest(addressSchema), CustomerController.createAddress);
router.get('/addresses/:addressId', CustomerController.getAddress);
router.patch(
  '/addresses/:addressId',
  validateRequest(updateAddressSchema),
  CustomerController.updateAddress,
);
router.delete('/addresses/:addressId', CustomerController.deleteAddress);
router.post('/addresses/:addressId/set-default', CustomerController.setDefault);

export const CustomerRoutes = router;
