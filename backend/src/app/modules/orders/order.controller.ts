import httpStatus from 'http-status';
import type { Request } from 'express';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { OrderService } from './order.service';
import { barcodeSchema, branchIdSchema, createPosOrderSchema, orderIdSchema, orderListQuerySchema, orderReasonSchema, posCartValidationSchema, posProductQuerySchema, updateOrderStatusSchema } from './order.validation';

const businessId = (req: Request) => branchIdSchema.parse(req.params.businessId);
const branchId = (req: Request) => branchIdSchema.parse(req.params.branchId);
const orderId = (req: Request) => orderIdSchema.parse(req.params.orderId);
const actor = (req: Request) => ({ userId: currentUser(req).userId, memberId: currentBusinessMember(req).id, role: currentBusinessMember(req).role });
const meta = (page: { page: number; limit: number; total: number; totalPages: number }) => ({ page: page.page, limit: page.limit, dataCount: page.total, totalPages: page.totalPages });

const listPosProducts = catchAsync(async (req, res) => {
  const result = await OrderService.listPosProducts(businessId(req), branchId(req), posProductQuerySchema.parse(req.query));
  send(res, { message: 'POS products retrieved successfully', data: result.items, meta: meta(result.pagination) });
});
const getPosBarcode = catchAsync(async (req, res) => send(res, { message: 'POS barcode resolved successfully', data: await OrderService.getPosBarcode(businessId(req), branchId(req), barcodeSchema.parse(req.params.barcode)) }));
const validatePosCart = catchAsync(async (req, res) => {
  const payload = posCartValidationSchema.parse(req.body);
  send(res, { message: 'POS cart validated successfully', data: await OrderService.validatePosCart(businessId(req), branchId(req), payload.items) });
});
const createPosOrder = catchAsync(async (req, res) => send(res, { status: httpStatus.CREATED, message: 'POS order completed successfully', data: await OrderService.createPosOrder(businessId(req), actor(req), createPosOrderSchema.parse(req.body)) }));
const getPosReceipt = catchAsync(async (req, res) => send(res, { message: 'POS receipt retrieved successfully', data: await OrderService.getOrder(businessId(req), orderId(req), actor(req)) }));
const listOrders = catchAsync(async (req, res) => {
  const result = await OrderService.listOrders(businessId(req), actor(req), orderListQuerySchema.parse(req.query));
  send(res, { message: 'Orders retrieved successfully', data: result.items, meta: meta(result.pagination) });
});
const getOrder = catchAsync(async (req, res) => send(res, { message: 'Order retrieved successfully', data: await OrderService.getOrder(businessId(req), orderId(req), actor(req)) }));
const confirmOrder = catchAsync(async (req, res) => send(res, { message: 'Order confirmed successfully', data: await OrderService.transitionOrder(businessId(req), orderId(req), actor(req), 'CONFIRMED') }));
const rejectOrder = catchAsync(async (req, res) => {
  const payload = orderReasonSchema.parse(req.body);
  send(res, { message: 'Order rejected successfully', data: await OrderService.transitionOrder(businessId(req), orderId(req), actor(req), 'REJECTED', payload.reason) });
});
const cancelOrder = catchAsync(async (req, res) => {
  const payload = orderReasonSchema.parse(req.body);
  send(res, { message: 'Order cancelled successfully', data: await OrderService.transitionOrder(businessId(req), orderId(req), actor(req), 'CANCELLED', payload.reason) });
});
const updateOrderStatus = catchAsync(async (req, res) => {
  const payload = updateOrderStatusSchema.parse(req.body);
  send(res, { message: 'Order status updated successfully', data: await OrderService.transitionOrder(businessId(req), orderId(req), actor(req), payload.status, payload.reason) });
});
const posSummary = catchAsync(async (req, res) => send(res, { message: 'POS summary retrieved successfully', data: await OrderService.posSummary(businessId(req), branchId(req), actor(req), typeof req.query.date === 'string' ? req.query.date : undefined) }));

export const OrderController = { listPosProducts, getPosBarcode, validatePosCart, createPosOrder, getPosReceipt, listOrders, getOrder, confirmOrder, rejectOrder, cancelOrder, updateOrderStatus, posSummary };
