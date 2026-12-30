import { Router } from 'express';
import { rateLimit } from '../../middlewares/rateLimit';
import { StorefrontController } from './storefront.controller';
import { requireAuth } from '../../middlewares/auth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import validateRequest from '../../middlewares/validateRequest';
import { pickupBranchesSchema, storefrontBrandingSchema } from './storefront.validation';

const router = Router();
const publicReadLimit = rateLimit('storefront-read', 120, 60);

router.get('/storefront', publicReadLimit, StorefrontController.getDefaultStorefront);
router.get('/storefront/:businessSlug', publicReadLimit, StorefrontController.getStorefront);
router.get('/storefront/:businessSlug/products', publicReadLimit, StorefrontController.listProducts);
router.get('/storefront/:businessSlug/categories', publicReadLimit, StorefrontController.listCategories);
router.get('/storefront/:businessSlug/branches', publicReadLimit, StorefrontController.listBranches);
router.post('/storefront/:businessSlug/pickup-branches', publicReadLimit, validateRequest(pickupBranchesSchema), StorefrontController.listPickupBranches);
router.get('/storefront/:businessSlug/branches/:branchId/availability', publicReadLimit, StorefrontController.getBranchAvailability);
router.get('/storefront/:businessSlug/products/:slug', publicReadLimit, StorefrontController.getProduct);
router.put('/businesses/:businessId/storefront-branding', requireAuth, requireBusinessRole('ADMIN', 'MANAGER'), validateRequest(storefrontBrandingSchema), StorefrontController.updateBranding);
router.post('/businesses/:businessId/cloudinary/upload-signature', requireAuth, requireBusinessRole('ADMIN', 'MANAGER'), StorefrontController.cloudinaryUploadSignature);

export const StorefrontRoutes = router;
