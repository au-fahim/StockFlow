import type { Request } from 'express';
import { currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { OperationsService } from './operations.service';
import { auditLogIdSchema, auditLogQuerySchema, businessIdSchema, inventoryReportQuerySchema, productsReportQuerySchema, reportQuerySchema } from './operations.validation';

const businessId = (req: Request) => businessIdSchema.parse(req.params.businessId);
const auditLogId = (req: Request) => auditLogIdSchema.parse(req.params.auditLogId);
const businessSummary = catchAsync(async (req, res) => send(res, { message: 'Business summary retrieved successfully', data: await OperationsService.businessSummary(currentUser(req), businessId(req), reportQuerySchema.parse(req.query)) }));
const branchSummary = catchAsync(async (req, res) => send(res, { message: 'Branch summary retrieved successfully', data: await OperationsService.branchSummary(currentUser(req), businessId(req), reportQuerySchema.parse(req.query)) }));
const salesReport = catchAsync(async (req, res) => send(res, { message: 'Sales report retrieved successfully', data: await OperationsService.salesReport(currentUser(req), businessId(req), reportQuerySchema.parse(req.query)) }));
const inventoryReport = catchAsync(async (req, res) => send(res, { message: 'Inventory report retrieved successfully', data: await OperationsService.inventoryReport(currentUser(req), businessId(req), inventoryReportQuerySchema.parse(req.query)) }));
const ordersReport = catchAsync(async (req, res) => send(res, { message: 'Order report retrieved successfully', data: await OperationsService.ordersReport(currentUser(req), businessId(req), reportQuerySchema.parse(req.query)) }));
const paymentsReport = catchAsync(async (req, res) => send(res, { message: 'Payment summary retrieved successfully', data: await OperationsService.paymentsReport(currentUser(req), businessId(req), reportQuerySchema.parse(req.query)) }));
const productsReport = catchAsync(async (req, res) => {
  const { report, meta } = await OperationsService.productsReport(currentUser(req), businessId(req), productsReportQuerySchema.parse(req.query));
  send(res, { message: 'Product performance retrieved successfully', data: report, meta });
});
const listAuditLogs = catchAsync(async (req, res) => {
  const result = await OperationsService.listAuditLogs(currentUser(req), businessId(req), auditLogQuerySchema.parse(req.query));
  send(res, { message: 'Audit logs retrieved successfully', data: result.items, meta: { page: result.pagination.page, limit: result.pagination.limit, dataCount: result.pagination.total, totalPages: result.pagination.pages } });
});
const getAuditLog = catchAsync(async (req, res) => send(res, { message: 'Audit log retrieved successfully', data: await OperationsService.getAuditLog(currentUser(req), businessId(req), auditLogId(req)) }));

export const OperationsController = { businessSummary, branchSummary, salesReport, inventoryReport, ordersReport, paymentsReport, productsReport, listAuditLogs, getAuditLog };
