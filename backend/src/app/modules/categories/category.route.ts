import { Router } from 'express';
import { requireAuth } from '../../middlewares/requireAuth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import validateRequest from '../../middlewares/validateRequest';
import { CategoryController } from './category.controller';
import { createCategorySchema, updateCategorySchema } from './category.validation';

const router = Router({ mergeParams: true });
const activeBusinessMember = requireBusinessRole('ADMIN', 'MANAGER', 'STAFF');

router.get('/', requireAuth, activeBusinessMember, CategoryController.listCategories);
router.get('/:categoryId', requireAuth, activeBusinessMember, CategoryController.getCategory);
router.post(
    '/',
    requireAuth,
    requireBusinessRole('ADMIN'),
    validateRequest(createCategorySchema),
    CategoryController.createCategory,
);
router.patch(
    '/:categoryId',
    requireAuth,
    requireBusinessRole('ADMIN'),
    validateRequest(updateCategorySchema),
    CategoryController.updateCategory,
);
router.delete(
    '/:categoryId',
    requireAuth,
    requireBusinessRole('ADMIN'),
    CategoryController.deleteCategory,
);

export const CategoryRoutes = router;
