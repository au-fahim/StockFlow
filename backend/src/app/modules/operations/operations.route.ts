import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import { OperationsController } from './operations.controller';

const router = Router({ mergeParams: true });
// Only reports and audit logs require elevated roles; other business routes enforce their own guards.
router.use(['/reports', '/audit-logs'], requireAuth, requireBusinessRole('ADMIN', 'MANAGER'));
router.get('/reports/business-summary', OperationsController.businessSummary);
router.get('/reports/branch-summary', OperationsController.branchSummary);
router.get('/reports/sales', OperationsController.salesReport);
router.get('/reports/inventory', OperationsController.inventoryReport);
router.get('/reports/orders', OperationsController.ordersReport);
router.get('/reports/payments', OperationsController.paymentsReport);
router.get('/reports/products', OperationsController.productsReport);
router.get('/audit-logs', OperationsController.listAuditLogs);
router.get('/audit-logs/:auditLogId', OperationsController.getAuditLog);

export const OperationsRoutes = router;
