import httpStatus from 'http-status';
import type { Request } from 'express';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { InventoryService } from './inventory.service';
import { adjustmentListQuerySchema, branchIdSchema, businessIdSchema, createAdjustmentSchema, inventoryLedgerQuerySchema, inventoryListQuerySchema, rejectAdjustmentSchema, requestIdSchema, variantIdSchema } from './inventory.validation';

const businessId = (req: Request) => businessIdSchema.parse(req.params.businessId);
const branchId = (req: Request) => branchIdSchema.parse(req.params.branchId);
const variantId = (req: Request) => variantIdSchema.parse(req.params.variantId);
const requestId = (req: Request) => requestIdSchema.parse(req.params.requestId);
const actor = (req: Request) => ({ memberId: currentBusinessMember(req).id, userId: currentUser(req).userId, role: currentBusinessMember(req).role });
const paginationMeta = (value: { page: number; limit: number; total: number; totalPages: number }) => ({ page: value.page, limit: value.limit, dataCount: value.total, totalPages: value.totalPages });

const listBranchInventory = catchAsync(async (req, res) => {
    const result = await InventoryService.listBranchInventory(businessId(req), branchId(req), inventoryListQuerySchema.parse(req.query));
    send(res, { message: 'Branch inventory retrieved successfully', data: result.items, meta: paginationMeta(result.pagination) });
});
const getBranchInventory = catchAsync(async (req, res) => {
    send(res, { message: 'Inventory balance retrieved successfully', data: await InventoryService.getBranchInventory(businessId(req), branchId(req), variantId(req)) });
});
const listLedger = catchAsync(async (req, res) => {
    const result = await InventoryService.listLedger(businessId(req), branchId(req), inventoryLedgerQuerySchema.parse(req.query));
    send(res, { message: 'Inventory ledger retrieved successfully', data: result.items, meta: paginationMeta(result.pagination) });
});
const getAvailability = catchAsync(async (req, res) => {
    send(res, { message: 'Inventory availability retrieved successfully', data: await InventoryService.getAvailability(businessId(req), variantId(req), actor(req)) });
});
const createAdjustment = catchAsync(async (req, res) => {
    send(res, { status: httpStatus.CREATED, message: 'Stock adjustment request created successfully', data: await InventoryService.createAdjustment(businessId(req), actor(req), createAdjustmentSchema.parse(req.body)) });
});
const listAdjustments = catchAsync(async (req, res) => {
    const result = await InventoryService.listAdjustments(businessId(req), actor(req), adjustmentListQuerySchema.parse(req.query));
    send(res, { message: 'Stock adjustment requests retrieved successfully', data: result.items, meta: paginationMeta(result.pagination) });
});
const getAdjustment = catchAsync(async (req, res) => {
    send(res, { message: 'Stock adjustment request retrieved successfully', data: await InventoryService.getAdjustment(businessId(req), requestId(req), actor(req)) });
});
const approveAdjustment = catchAsync(async (req, res) => {
    send(res, { message: 'Stock adjustment approved successfully', data: await InventoryService.approveAdjustment(businessId(req), requestId(req), actor(req)) });
});
const rejectAdjustment = catchAsync(async (req, res) => {
    const payload = rejectAdjustmentSchema.parse(req.body);
    send(res, { message: 'Stock adjustment rejected successfully', data: await InventoryService.rejectAdjustment(businessId(req), requestId(req), actor(req), payload.reason) });
});

export const InventoryController = { listBranchInventory, getBranchInventory, listLedger, getAvailability, createAdjustment, listAdjustments, getAdjustment, approveAdjustment, rejectAdjustment };
