import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import validateRequest from '../../middlewares/validateRequest';
import { ProductController } from './product.controller';
import {
    branchAvailabilitySchema, createImageSchema, createProductSchema, createVariantSchema, updateImageSchema,
    updateProductSchema, updateVariantSchema,
} from './product.validation';

const router = Router({ mergeParams: true });
const businessMember = requireBusinessRole('ADMIN', 'MANAGER', 'STAFF');
const admin = requireBusinessRole('ADMIN');

router.get('/', requireAuth, businessMember, ProductController.listProducts);
router.post('/', requireAuth, admin, validateRequest(createProductSchema), ProductController.createProduct);
router.get('/:productId', requireAuth, businessMember, ProductController.getProduct);
router.get('/:productId/branches', requireAuth, admin, ProductController.listBranchAvailability);
router.put('/:productId/branches/:branchId/availability', requireAuth, admin, validateRequest(branchAvailabilitySchema), ProductController.setBranchAvailability);
router.patch('/:productId', requireAuth, admin, validateRequest(updateProductSchema), ProductController.updateProduct);
router.delete('/:productId', requireAuth, admin, ProductController.archiveProduct);

router.get('/:productId/variants', requireAuth, businessMember, ProductController.listVariants);
router.post('/:productId/variants', requireAuth, admin, validateRequest(createVariantSchema), ProductController.createVariant);
router.get('/:productId/variants/:variantId', requireAuth, businessMember, ProductController.getVariant);
router.patch('/:productId/variants/:variantId', requireAuth, admin, validateRequest(updateVariantSchema), ProductController.updateVariant);
router.delete('/:productId/variants/:variantId', requireAuth, admin, ProductController.archiveVariant);

router.post('/:productId/images', requireAuth, admin, validateRequest(createImageSchema), ProductController.createImage);
router.patch('/:productId/images/:imageId', requireAuth, admin, validateRequest(updateImageSchema), ProductController.updateImage);
router.delete('/:productId/images/:imageId', requireAuth, admin, ProductController.deleteImage);

export const ProductRoutes = router;
