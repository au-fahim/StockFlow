import { Router } from 'express';
import { rateLimit } from '../../middlewares/rateLimit';
import { StorefrontController } from './storefront.controller';

const router = Router();
const publicReadLimit = rateLimit('storefront-read', 120, 60);

router.get('/storefront/:businessSlug', publicReadLimit, StorefrontController.getStorefront);
router.get('/storefront/:businessSlug/products', publicReadLimit, StorefrontController.listProducts);
router.get('/storefront/:businessSlug/categories', publicReadLimit, StorefrontController.listCategories);
router.get('/storefront/:businessSlug/branches', publicReadLimit, StorefrontController.listBranches);
router.get('/storefront/:businessSlug/branches/:branchId/availability', publicReadLimit, StorefrontController.getBranchAvailability);
router.get('/storefront/:businessSlug/products/:slug', publicReadLimit, StorefrontController.getProduct);

export const StorefrontRoutes = router;
