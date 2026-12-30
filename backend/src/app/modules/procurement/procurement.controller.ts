import httpStatus from 'http-status';
import type { Request } from 'express';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { ProcurementService } from './procurement.service';
import {
  businessIdSchema,
  discrepancySchema,
  goodsReceiptIdSchema,
  goodsReceiptListQuerySchema,
  purchaseOrderIdSchema,
  purchaseOrderIdBodySchema,
  purchaseOrderListQuerySchema,
  purchaseOrderPayloadSchema,
  purchaseOrderUpdateSchema,
  supplierIdSchema,
  supplierListQuerySchema,
  supplierPayloadSchema,
  supplierUpdateSchema,
  submitGoodsReceiptSchema,
} from './procurement.validation';

const businessId = (req: Request) => businessIdSchema.parse(req.params.businessId);
const actor = (req: Request) => ({ userId: currentUser(req).userId, memberId: currentBusinessMember(req).id, role: currentBusinessMember(req).role });
const paginationMeta = (page: { page: number; limit: number; total: number; totalPages: number }) => ({ page: page.page, limit: page.limit, dataCount: page.total, totalPages: page.totalPages });

const listSuppliers = catchAsync(async (req, res) => {
  const result = await ProcurementService.listSuppliers(businessId(req), supplierListQuerySchema.parse(req.query));
  send(res, { message: 'Suppliers retrieved successfully', data: result.items, meta: paginationMeta(result.pagination) });
});
const createSupplier = catchAsync(async (req, res) => send(res, { status: httpStatus.CREATED, message: 'Supplier created successfully', data: await ProcurementService.createSupplier(businessId(req), actor(req), supplierPayloadSchema.parse(req.body)) }));
const getSupplier = catchAsync(async (req, res) => send(res, { message: 'Supplier retrieved successfully', data: await ProcurementService.getSupplier(businessId(req), supplierIdSchema.parse(req.params.supplierId)) }));
const updateSupplier = catchAsync(async (req, res) => send(res, { message: 'Supplier updated successfully', data: await ProcurementService.updateSupplier(businessId(req), supplierIdSchema.parse(req.params.supplierId), actor(req), supplierUpdateSchema.parse(req.body)) }));
const deactivateSupplier = catchAsync(async (req, res) => send(res, { message: 'Supplier deactivated successfully', data: await ProcurementService.deactivateSupplier(businessId(req), supplierIdSchema.parse(req.params.supplierId), actor(req)) }));

const listPurchaseOrders = catchAsync(async (req, res) => {
  const result = await ProcurementService.listPurchaseOrders(businessId(req), actor(req), purchaseOrderListQuerySchema.parse(req.query));
  send(res, { message: 'Purchase orders retrieved successfully', data: result.items, meta: paginationMeta(result.pagination) });
});
const createPurchaseOrder = catchAsync(async (req, res) => send(res, { status: httpStatus.CREATED, message: 'Purchase order created successfully', data: await ProcurementService.createPurchaseOrder(businessId(req), actor(req), purchaseOrderPayloadSchema.parse(req.body)) }));
const getPurchaseOrder = catchAsync(async (req, res) => send(res, { message: 'Purchase order retrieved successfully', data: await ProcurementService.getPurchaseOrder(businessId(req), purchaseOrderIdSchema.parse(req.params.purchaseOrderId), actor(req)) }));
const updatePurchaseOrder = catchAsync(async (req, res) => send(res, { message: 'Purchase order updated successfully', data: await ProcurementService.updatePurchaseOrder(businessId(req), purchaseOrderIdSchema.parse(req.params.purchaseOrderId), actor(req), purchaseOrderUpdateSchema.parse(req.body)) }));
const approvePurchaseOrder = catchAsync(async (req, res) => send(res, { message: 'Purchase order approved successfully', data: await ProcurementService.approvePurchaseOrder(businessId(req), purchaseOrderIdSchema.parse(req.params.purchaseOrderId), actor(req)) }));
const cancelPurchaseOrder = catchAsync(async (req, res) => send(res, { message: 'Purchase order cancelled successfully', data: await ProcurementService.cancelPurchaseOrder(businessId(req), purchaseOrderIdSchema.parse(req.params.purchaseOrderId), actor(req)) }));

const listGoodsReceipts = catchAsync(async (req, res) => {
  const result = await ProcurementService.listGoodsReceipts(businessId(req), actor(req), goodsReceiptListQuerySchema.parse(req.query));
  send(res, { message: 'Goods receipts retrieved successfully', data: result.items, meta: paginationMeta(result.pagination) });
});
const createGoodsReceipt = catchAsync(async (req, res) => {
  const input = purchaseOrderIdBodySchema.parse(req.body);
  send(res, { status: httpStatus.CREATED, message: 'Goods receipt created successfully', data: await ProcurementService.createGoodsReceipt(businessId(req), input.purchaseOrderId, actor(req)) });
});
const getGoodsReceipt = catchAsync(async (req, res) => send(res, { message: 'Goods receipt retrieved successfully', data: await ProcurementService.getGoodsReceipt(businessId(req), goodsReceiptIdSchema.parse(req.params.receiptId), actor(req)) }));
const submitGoodsReceipt = catchAsync(async (req, res) => send(res, { message: 'Goods receipt submitted successfully', data: await ProcurementService.submitGoodsReceipt(businessId(req), goodsReceiptIdSchema.parse(req.params.receiptId), actor(req), submitGoodsReceiptSchema.parse(req.body)) }));
const approveGoodsReceipt = catchAsync(async (req, res) => send(res, { message: 'Goods receipt approved successfully', data: await ProcurementService.approveGoodsReceipt(businessId(req), goodsReceiptIdSchema.parse(req.params.receiptId), actor(req)) }));
const reportGoodsReceiptDiscrepancy = catchAsync(async (req, res) => {
  const input = discrepancySchema.parse(req.body);
  send(res, { message: 'Goods receipt discrepancy reported successfully', data: await ProcurementService.reportGoodsReceiptDiscrepancy(businessId(req), goodsReceiptIdSchema.parse(req.params.receiptId), actor(req), input.reason) });
});

export const ProcurementController = {
  listSuppliers, createSupplier, getSupplier, updateSupplier, deactivateSupplier,
  listPurchaseOrders, createPurchaseOrder, getPurchaseOrder, updatePurchaseOrder, approvePurchaseOrder, cancelPurchaseOrder,
  listGoodsReceipts, createGoodsReceipt, getGoodsReceipt, submitGoodsReceipt, approveGoodsReceipt, reportGoodsReceiptDiscrepancy,
};
