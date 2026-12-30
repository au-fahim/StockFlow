import express, { type Request, Router } from 'express';
import status from 'http-status';
import { z } from 'zod';
import config from '../../config';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { enabledProviders, PROVIDERS } from './gateway';
import { OnlinePaymentService } from './online.service';

const orderId = z.uuid('Order ID must be a valid UUID');
const startSchema = z.object({ provider: z.enum(PROVIDERS) }).strict();
const cardId = z.string().regex(/^pm_\w{1,100}$/, 'Card ID is not valid');

/**
 * Called by the gateways, not by the shop, so it is mounted before the origin check.
 * Nothing here trusts the caller: Stripe signs its messages and SSLCOMMERZ results are looked up again.
 */
export const GatewayRoutes = Router();
const gatewayLimit = rateLimit('payment-gateway', 300, 60);
const form = express.urlencoded({ extended: false, limit: '50kb' });

GatewayRoutes.get('/providers', (_req, res) => {
  send(res, { message: 'Ways to pay online', data: enabledProviders() });
});
GatewayRoutes.post('/stripe/webhook', gatewayLimit, express.raw({ type: 'application/json', limit: '1mb' }), catchAsync(async (req, res) => {
  await OnlinePaymentService.stripeResult(req.body, req.get('stripe-signature'));
  send(res, { message: 'Received' });
}));
GatewayRoutes.post('/sslcommerz/ipn', gatewayLimit, form, catchAsync(async (req, res) => {
  await OnlinePaymentService.sslCommerzResult(req.body ?? {});
  send(res, { message: 'Received' });
}));
/** The customer's browser is sent here by SSLCOMMERZ, so the answer is always a page. */
GatewayRoutes.post('/sslcommerz/return', gatewayLimit, form, catchAsync(async (req, res) => {
  const body = req.body ?? {};
  const result = await OnlinePaymentService.sslCommerzResult(body).catch((error: unknown) => {
    console.error('SSLCOMMERZ return failed:', error instanceof Error ? error.message : error);
    return null;
  });
  res.redirect(status.SEE_OTHER, `${config.frontend_url}/dashboard/user/orders${result ? `/${result.orderId}?payment=${result.outcome}` : ''}`);
}));

/** Mounted under /me. */
export const MyPaymentRoutes = Router();
// Customers behind one address must not use up each other's attempts.
const byUser = (req: Request) => currentUser(req).userId;
MyPaymentRoutes.post('/orders/:orderId/pay', requireAuth, rateLimit('payment-start', 20, 600, byUser), catchAsync(async (req, res) => {
  const { provider } = startSchema.parse(req.body);
  send(res, { message: 'Payment started', data: await OnlinePaymentService.start(currentUser(req).userId, orderId.parse(req.params.orderId), provider) });
}));
MyPaymentRoutes.post('/orders/:orderId/payment-check', requireAuth, rateLimit('payment-check', 60, 600, byUser), catchAsync(async (req, res) => {
  send(res, { message: 'Payment checked', data: await OnlinePaymentService.refresh(currentUser(req).userId, orderId.parse(req.params.orderId)) });
}));
MyPaymentRoutes.get('/cards', requireAuth, catchAsync(async (req, res) => {
  send(res, { message: 'Saved cards', data: await OnlinePaymentService.listCards(currentUser(req).userId) });
}));
MyPaymentRoutes.delete('/cards/:cardId', requireAuth, catchAsync(async (req, res) => {
  await OnlinePaymentService.removeCard(currentUser(req).userId, cardId.parse(req.params.cardId));
  send(res, { message: 'Card removed' });
}));
