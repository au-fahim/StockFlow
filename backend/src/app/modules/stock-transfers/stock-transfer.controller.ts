import httpStatus from 'http-status';
import type { Request } from 'express';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { StockTransferService } from './stock-transfer.service';
import { businessIdSchema, createTransferSchema, discrepancySchema, dispatchTransferSchema, receiveTransferSchema, transferIdSchema, transferListQuerySchema, transferReasonSchema } from './stock-transfer.validation';

const businessId = (req: Request) => businessIdSchema.parse(req.params.businessId);
const transferId = (req: Request) => transferIdSchema.parse(req.params.transferId);
const actor = (req: Request) => ({ memberId: currentBusinessMember(req).id, userId: currentUser(req).userId, role: currentBusinessMember(req).role });
const meta = (pagination: { page: number; limit: number; total: number; totalPages: number }) => ({ page: pagination.page, limit: pagination.limit, dataCount: pagination.total, totalPages: pagination.totalPages });

const createTransfer = catchAsync(async (req, res) => {
    send(res, { status: httpStatus.CREATED, message: 'Stock transfer requested successfully', data: await StockTransferService.createTransfer(businessId(req), actor(req), createTransferSchema.parse(req.body)) });
});
const listTransfers = catchAsync(async (req, res) => {
    const result = await StockTransferService.listTransfers(businessId(req), actor(req), transferListQuerySchema.parse(req.query));
    send(res, { message: 'Stock transfers retrieved successfully', data: result.items, meta: meta(result.pagination) });
});
const getTransfer = catchAsync(async (req, res) => {
    send(res, { message: 'Stock transfer retrieved successfully', data: await StockTransferService.getTransfer(businessId(req), transferId(req), actor(req)) });
});
const approveTransfer = catchAsync(async (req, res) => {
    send(res, { message: 'Stock transfer approved successfully', data: await StockTransferService.approveTransfer(businessId(req), transferId(req), actor(req)) });
});
const rejectTransfer = catchAsync(async (req, res) => {
    const payload = transferReasonSchema.parse(req.body);
    send(res, { message: 'Stock transfer rejected successfully', data: await StockTransferService.rejectTransfer(businessId(req), transferId(req), actor(req), payload.reason) });
});
const cancelTransfer = catchAsync(async (req, res) => {
    send(res, { message: 'Stock transfer cancelled successfully', data: await StockTransferService.cancelTransfer(businessId(req), transferId(req), actor(req)) });
});
const dispatchTransfer = catchAsync(async (req, res) => {
    send(res, { message: 'Stock transfer dispatched successfully', data: await StockTransferService.dispatchTransfer(businessId(req), transferId(req), actor(req), dispatchTransferSchema.parse(req.body)) });
});
const receiveTransfer = catchAsync(async (req, res) => {
    send(res, { message: 'Stock transfer receipt recorded successfully', data: await StockTransferService.receiveTransfer(businessId(req), transferId(req), actor(req), receiveTransferSchema.parse(req.body)) });
});
const reportDiscrepancy = catchAsync(async (req, res) => {
    const payload = discrepancySchema.parse(req.body);
    send(res, { message: 'Stock transfer discrepancy reported successfully', data: await StockTransferService.reportDiscrepancy(businessId(req), transferId(req), actor(req), payload.reason, payload.metadata) });
});

export const StockTransferController = { createTransfer, listTransfers, getTransfer, approveTransfer, rejectTransfer, cancelTransfer, dispatchTransfer, receiveTransfer, reportDiscrepancy };
