import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBranchAccess } from '../../middlewares/requireBranchAccess';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import { OrderController } from './order.controller';

const router = Router({ mergeParams: true });
const member = requireBusinessRole('ADMIN', 'MANAGER', 'STAFF');

router.get('/branches/:branchId/pos/products', requireAuth, requireBranchAccess('ADMIN', 'MANAGER', 'STAFF'), OrderController.listPosProducts);
router.get('/branches/:branchId/pos/barcode/:barcode', requireAuth, requireBranchAccess('ADMIN', 'MANAGER', 'STAFF'), OrderController.getPosBarcode);
router.post('/branches/:branchId/pos/cart-validation', requireAuth, requireBranchAccess('ADMIN', 'MANAGER', 'STAFF'), OrderController.validatePosCart);
router.get('/branches/:branchId/pos/summary', requireAuth, requireBranchAccess('ADMIN', 'MANAGER', 'STAFF'), OrderController.posSummary);
router.post('/pos/orders', requireAuth, member, OrderController.createPosOrder);
router.get('/pos/orders/:orderId/receipt', requireAuth, member, OrderController.getPosReceipt);
router.get('/orders', requireAuth, member, OrderController.listOrders);
router.get('/orders/:orderId', requireAuth, member, OrderController.getOrder);
router.post('/orders/:orderId/confirm', requireAuth, member, OrderController.confirmOrder);
router.post('/orders/:orderId/reject', requireAuth, member, OrderController.rejectOrder);
router.post('/orders/:orderId/cancel', requireAuth, member, OrderController.cancelOrder);
router.patch('/orders/:orderId/status', requireAuth, member, OrderController.updateOrderStatus);

export const OrderRoutes = router;
