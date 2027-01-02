import { type Request, Router } from 'express';
import { z } from 'zod';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { storefrontProductParamsSchema } from '../storefront/storefront.validation';
import { ReviewService, reviewSchema } from './review.service';

const pageSchema = z.coerce.number().int().min(1).max(10_000).default(1);
const productId = (req: Request) => z.uuid('Product ID must be a valid UUID').parse(req.params.productId);
const userId = (req: Request) => currentUser(req).userId;

/** Mounted under /storefront. */
export const ProductReviewRoutes = Router();
ProductReviewRoutes.get('/:businessSlug/products/:slug/reviews', rateLimit('review-read', 120, 60), catchAsync(async (req, res) => {
  const { businessSlug, slug } = storefrontProductParamsSchema.parse(req.params);
  send(res, { message: 'Product reviews', data: await ReviewService.list(businessSlug, slug, pageSchema.parse(req.query.page)) });
}));

/** Mounted under /me/reviews. */
export const MyReviewRoutes = Router();
MyReviewRoutes.use(requireAuth);
MyReviewRoutes.get('/:productId', catchAsync(async (req, res) => {
  send(res, { message: 'My review', data: await ReviewService.mine(userId(req), productId(req)) });
}));
MyReviewRoutes.put('/:productId', rateLimit('review-write', 30, 600, userId), catchAsync(async (req, res) => {
  send(res, { message: 'Review saved', data: await ReviewService.save(userId(req), productId(req), reviewSchema.parse(req.body)) });
}));
MyReviewRoutes.delete('/:productId', catchAsync(async (req, res) => {
  await ReviewService.remove(userId(req), productId(req));
  send(res, { message: 'Review deleted' });
}));
