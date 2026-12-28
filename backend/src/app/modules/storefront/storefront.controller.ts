import type { Request } from 'express';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { StorefrontService } from './storefront.service';
import { currentBusinessMember } from '../../middlewares/auth';
import { storefrontBranchParamsSchema, storefrontCategoryQuerySchema, storefrontListQuerySchema, storefrontProductParamsSchema, storefrontSlugSchema } from './storefront.validation';
import { z } from 'zod';
import { createHmac } from 'node:crypto';
import config from '../../config';
import AppError from '../../utils/appError';
import httpStatus from 'http-status';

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

const cloudinaryUploadSignature = catchAsync(async (req, res) => {
  const member = currentBusinessMember(req);
  const businessId = z.uuid().parse(req.params.businessId);
  await StorefrontService.assertCanManageStorefront(businessId, member.id, member.role as 'ADMIN' | 'MANAGER');
  const { cloudName, apiKey, apiSecret } = config.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) throw new AppError(httpStatus.SERVICE_UNAVAILABLE, 'Cloudinary is not configured. Add CLOUDINARY_* values to backend/.env and restart the API.');
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'stockflow/products';
  const signature = createHmac('sha1', apiSecret).update(`folder=${folder}&timestamp=${timestamp}`).digest('hex');
  send(res, { message: 'Cloudinary upload signature created', data: { cloudName, apiKey, timestamp, folder, signature } });
});

export const StorefrontController = { getStorefront, getDefaultStorefront, listProducts, listCategories, listBranches, getProduct, getBranchAvailability, updateBranding, cloudinaryUploadSignature };
