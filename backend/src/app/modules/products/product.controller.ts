import httpStatus from 'http-status';
import type { Request } from 'express';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { ProductService } from './product.service';
import {
    branchAvailabilitySchema, branchIdSchema, businessIdSchema, imageIdSchema, productIdSchema, productListQuerySchema, variantIdSchema,
} from './product.validation';

const id = (schema: typeof businessIdSchema, value: unknown) => schema.parse(value);
const businessId = (req: Request) => id(businessIdSchema, req.params.businessId);
const productId = (req: Request) => id(productIdSchema, req.params.productId);
const variantId = (req: Request) => id(variantIdSchema, req.params.variantId);
const branchId = (req: Request) => id(branchIdSchema, req.params.branchId);
const imageId = (req: Request) => id(imageIdSchema, req.params.imageId);
const actor = (req: Request) => ({ userId: currentUser(req).userId, memberId: currentBusinessMember(req).id });

const createProduct = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { status: httpStatus.CREATED, message: 'Product created successfully', data: await ProductService.createProduct(businessId(req), a.userId, a.memberId, req.body) });
});
const listProducts = catchAsync(async (req, res) => {
    const result = await ProductService.listProducts(businessId(req), productListQuerySchema.parse(req.query));
    send(res, { message: 'Products retrieved successfully', data: result.items, meta: { page: result.pagination.page, limit: result.pagination.limit, dataCount: result.pagination.total, totalPages: result.pagination.pages } });
});
const getProduct = catchAsync(async (req, res) => send(res, { message: 'Product retrieved successfully', data: await ProductService.getProduct(businessId(req), productId(req)) }));
const listBranchAvailability = catchAsync(async (req, res) => send(res, {
    message: 'Product branch availability retrieved successfully',
    data: await ProductService.listBranchAvailability(businessId(req), productId(req)),
}));
const setBranchAvailability = catchAsync(async (req, res) => {
    const a = actor(req);
    const payload = branchAvailabilitySchema.parse(req.body);
    send(res, {
        message: 'Product branch availability updated successfully',
        data: await ProductService.setBranchAvailability(businessId(req), productId(req), branchId(req), a.userId, a.memberId, payload.isAvailable),
    });
});
const updateProduct = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Product updated successfully', data: await ProductService.updateProduct(businessId(req), productId(req), a.userId, a.memberId, req.body) });
});
const archiveProduct = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Product archived successfully', data: await ProductService.archiveProduct(businessId(req), productId(req), a.userId, a.memberId) });
});
const listVariants = catchAsync(async (req, res) => send(res, { message: 'Variants retrieved successfully', data: await ProductService.listVariants(businessId(req), productId(req)) }));
const getVariant = catchAsync(async (req, res) => send(res, { message: 'Variant retrieved successfully', data: await ProductService.getVariant(businessId(req), productId(req), variantId(req)) }));
const createVariant = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { status: httpStatus.CREATED, message: 'Variant created successfully', data: await ProductService.createVariant(businessId(req), productId(req), a.userId, a.memberId, req.body) });
});
const updateVariant = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Variant updated successfully', data: await ProductService.updateVariant(businessId(req), productId(req), variantId(req), a.userId, a.memberId, req.body) });
});
const archiveVariant = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Variant archived successfully', data: await ProductService.archiveVariant(businessId(req), productId(req), variantId(req), a.userId, a.memberId) });
});
const listImages = catchAsync(async (req, res) => send(res, { message: 'Product images retrieved successfully', data: await ProductService.listImages(businessId(req), productId(req)) }));
const createImage = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { status: httpStatus.CREATED, message: 'Product image created successfully', data: await ProductService.createImage(businessId(req), productId(req), a.userId, a.memberId, req.body) });
});
const updateImage = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Product image updated successfully', data: await ProductService.updateImage(businessId(req), productId(req), imageId(req), a.userId, a.memberId, req.body) });
});
const deleteImage = catchAsync(async (req, res) => {
    const a = actor(req);
    await ProductService.deleteImage(businessId(req), productId(req), imageId(req), a.userId, a.memberId);
    send(res, { message: 'Product image deleted successfully' });
});

export const ProductController = {
    createProduct, listProducts, getProduct, updateProduct, archiveProduct, listBranchAvailability, setBranchAvailability,
    listVariants, getVariant, createVariant, updateVariant, archiveVariant,
    listImages, createImage, updateImage, deleteImage,
};
