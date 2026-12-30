import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import { StockTransferController } from './stock-transfer.controller';

const router = Router({ mergeParams: true });
const member = requireBusinessRole('ADMIN', 'MANAGER', 'STAFF');
const approver = requireBusinessRole('ADMIN', 'MANAGER');

router.post('/stock-transfers', requireAuth, member, StockTransferController.createTransfer);
router.get('/stock-transfers', requireAuth, member, StockTransferController.listTransfers);
router.get('/stock-transfers/:transferId', requireAuth, member, StockTransferController.getTransfer);
router.post('/stock-transfers/:transferId/approve', requireAuth, approver, StockTransferController.approveTransfer);
router.post('/stock-transfers/:transferId/reject', requireAuth, approver, StockTransferController.rejectTransfer);
router.post('/stock-transfers/:transferId/cancel', requireAuth, member, StockTransferController.cancelTransfer);
router.post('/stock-transfers/:transferId/dispatch', requireAuth, member, StockTransferController.dispatchTransfer);
router.post('/stock-transfers/:transferId/receive', requireAuth, member, StockTransferController.receiveTransfer);
router.post('/stock-transfers/:transferId/report-discrepancy', requireAuth, member, StockTransferController.reportDiscrepancy);

export const StockTransferRoutes = router;
