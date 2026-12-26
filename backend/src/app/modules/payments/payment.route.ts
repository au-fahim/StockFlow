import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { PaymentController } from './payment.controller';

const router = Router();
router.use(requireAuth);
router.get('/payments/:paymentId', PaymentController.getPayment);
router.get('/orders/:orderId/payments', PaymentController.listOrderPayments);
router.post('/payments/:paymentId/record-cash', PaymentController.recordCash);
router.post('/payments/:paymentId/verify-offline', PaymentController.verifyOffline);
router.post('/payments/:paymentId/reconcile', PaymentController.reconcile);

export const PaymentRoutes = router;
