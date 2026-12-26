import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import { ProcurementController } from './procurement.controller';

const router = Router({ mergeParams: true });
const member = requireBusinessRole('ADMIN', 'MANAGER', 'STAFF');
const admin = requireBusinessRole('ADMIN');

router.get('/suppliers', requireAuth, admin, ProcurementController.listSuppliers);
router.post('/suppliers', requireAuth, admin, ProcurementController.createSupplier);
router.get('/suppliers/:supplierId', requireAuth, admin, ProcurementController.getSupplier);
router.patch('/suppliers/:supplierId', requireAuth, admin, ProcurementController.updateSupplier);
router.post('/suppliers/:supplierId/deactivate', requireAuth, admin, ProcurementController.deactivateSupplier);

router.get('/purchase-orders', requireAuth, member, ProcurementController.listPurchaseOrders);
router.post('/purchase-orders', requireAuth, admin, ProcurementController.createPurchaseOrder);
router.get('/purchase-orders/:purchaseOrderId', requireAuth, member, ProcurementController.getPurchaseOrder);
router.patch('/purchase-orders/:purchaseOrderId', requireAuth, admin, ProcurementController.updatePurchaseOrder);
router.post('/purchase-orders/:purchaseOrderId/approve', requireAuth, admin, ProcurementController.approvePurchaseOrder);
router.post('/purchase-orders/:purchaseOrderId/cancel', requireAuth, admin, ProcurementController.cancelPurchaseOrder);

router.get('/goods-receipts', requireAuth, member, ProcurementController.listGoodsReceipts);
router.post('/goods-receipts', requireAuth, member, ProcurementController.createGoodsReceipt);
router.get('/goods-receipts/:receiptId', requireAuth, member, ProcurementController.getGoodsReceipt);
router.post('/goods-receipts/:receiptId/submit', requireAuth, member, ProcurementController.submitGoodsReceipt);
router.post('/goods-receipts/:receiptId/approve', requireAuth, member, ProcurementController.approveGoodsReceipt);
router.post('/goods-receipts/:receiptId/report-discrepancy', requireAuth, member, ProcurementController.reportGoodsReceiptDiscrepancy);

export const ProcurementRoutes = router;
