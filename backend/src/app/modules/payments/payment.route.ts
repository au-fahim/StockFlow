import express, { Router } from 'express';
import z from 'zod';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import { catchAsync } from '../../utils/catchAsync';
import { uuidParam } from '../../utils/request';
import send from '../../utils/sendResponse';
import { readWebhook } from './gateway';
import { PaymentService } from './payment.service';

/** Mounted before express.json(), because the signature covers the raw request body. */
export const PaymentWebhookRoutes = Router();
PaymentWebhookRoutes.post(
  '/:provider',
  express.raw({ type: () => true, limit: '1mb' }),
  catchAsync(async (req, res) => {
    const event = readWebhook(req.params.provider, req.body, req.get('Stripe-Signature'));
    if (event) await PaymentService.handleEvent(event);
    send(res, { message: 'Received' });
  }),
);

const router = Router();
router.use(requireAuth);
router.post(
  '/create-intent',
  rateLimit('payment-intent', 30, 900),
  catchAsync(async (req, res) => {
    const { orderId } = z.object({ orderId: z.uuid() }).parse(req.body);
    const data = await PaymentService.createIntent(currentUser(req).userId, orderId);
    send(res, { message: 'Continue to payment', data });
  }),
);
router.get(
  '/:paymentId',
  catchAsync(async (req, res) => {
    const data = await PaymentService.get(currentUser(req), uuidParam(req, 'paymentId'));
    send(res, { message: 'Payment', data });
  }),
);
router.post(
  '/:paymentId/record-cash',
  catchAsync(async (req, res) => {
    const { amount } = z.object({ amount: z.number().positive() }).parse(req.body);
    const id = uuidParam(req, 'paymentId');
    const data = await PaymentService.recordCash(currentUser(req), id, amount);
    send(res, { message: 'Payment recorded', data });
  }),
);

export const PaymentRoutes = router;
