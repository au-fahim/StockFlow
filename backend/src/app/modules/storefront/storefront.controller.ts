import type { Request } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { StorefrontService } from './storefront.service';
import { currentBusinessMember } from '../../middlewares/auth';
import { storefrontBranchParamsSchema, storefrontCategoryQuerySchema, storefrontListQuerySchema, storefrontProductParamsSchema, storefrontSlugSchema } from './storefront.validation';
import { z } from 'zod';

const slug = (req: Request) => storefrontSlugSchema.parse(req.params.businessSlug);

const getStorefront = catchAsync(async (req, res) => send(res, {
  message: 'Storefront retrieved successfully',
  data: await StorefrontService.getStorefront(slug(req)),
}));

const getDefaultStorefront = catchAsync(async (_req, res) => send(res, {
  message: 'Storefront retrieved successfully',
  data: await StorefrontService.getDefaultStorefront(),
}));

const listProducts = catchAsync(async (req, res) => {
  const query = storefrontListQuerySchema.parse(req.query);
  const result = await StorefrontService.listProducts(slug(req), query);
  send(res, {
    message: 'Storefront products retrieved successfully',
    data: result.items,
    meta: { page: result.pagination.page, limit: result.pagination.limit, dataCount: result.pagination.total, totalPages: result.pagination.pages },
  });
});

const listCategories = catchAsync(async (req, res) => {
  const query = storefrontCategoryQuerySchema.parse(req.query);
  send(res, { message: 'Storefront categories retrieved successfully', data: await StorefrontService.listCategories(slug(req), query.branchId) });
});

const listBranches = catchAsync(async (req, res) => send(res, {
  message: 'Storefront branches retrieved successfully',
  data: await StorefrontService.listBranches(slug(req)),
}));

const getProduct = catchAsync(async (req, res) => {
  const params = storefrontProductParamsSchema.parse(req.params);
  const query = storefrontCategoryQuerySchema.parse(req.query);
  send(res, { message: 'Storefront product retrieved successfully', data: await StorefrontService.getProduct(params.businessSlug, params.slug, query.branchId) });
});

const getBranchAvailability = catchAsync(async (req, res) => {
  const params = storefrontBranchParamsSchema.parse(req.params);
  send(res, { message: 'Storefront branch availability retrieved successfully', data: await StorefrontService.getBranchAvailability(params.businessSlug, params.branchId) });
});

const updateBranding = catchAsync(async (req, res) => {
  const member = currentBusinessMember(req);
  const businessId = z.uuid().parse(req.params.businessId);
  send(res, { message: 'Storefront branding updated successfully', data: await StorefrontService.updateBranding(businessId, member.id, member.role as 'ADMIN' | 'MANAGER', req.body) });
});

export const StorefrontController = { getStorefront, getDefaultStorefront, listProducts, listCategories, listBranches, getProduct, getBranchAvailability, updateBranding };
