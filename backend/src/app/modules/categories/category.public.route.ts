import { Router } from 'express';
import httpStatus from 'http-status';
import AppError from '../../utils/appError';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { storeBusiness } from '../../utils/store';
import { CategoryService } from './category.service';
import { categoryIdSchema, categoryListQuerySchema } from './category.validation';

const router = Router();

router.get(
  '/',
  catchAsync(async (req, res) => {
    const business = await storeBusiness();
    // Public reads only expose ACTIVE categories.
    const query = categoryListQuerySchema.parse({ ...req.query, status: 'ACTIVE' });
    const categories = await CategoryService.listCategories(business.id, query);

    send(res, {
      status: httpStatus.OK,
      message: 'Categories Retrieved successfully',
      data: categories,
    });
  }),
);

router.get(
  '/:categoryId',
  catchAsync(async (req, res) => {
    const business = await storeBusiness();
    const category = await CategoryService.getCategory(
      business.id,
      categoryIdSchema.parse(req.params.categoryId),
    );
    if (category.status !== 'ACTIVE') {
      throw new AppError(httpStatus.NOT_FOUND, 'Category not found');
    }

    send(res, {
      status: httpStatus.OK,
      message: 'Category Retrieved successfully',
      data: category,
    });
  }),
);

export const PublicCategoryRoutes = router;
