import { Router } from 'express';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import { catchAsync } from '../../utils/catchAsync';
import { pageMeta, uuidParam } from '../../utils/request';
import send from '../../utils/sendResponse';
import { PaymentService } from '../payments/payment.service';
import { OrderService } from './order.service';
import {
  cancelSchema,
  listOrdersQuery,
  pickupSchema,
  reasonSchema,
  statusSchema,
} from './order.validation';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  catchAsync(async (req, res) => {
    const query = listOrdersQuery.parse(req.query);
    const { rows, count } = await OrderService.list(currentUser(req), query);
    send(res, { message: 'Orders', data: rows, meta: pageMeta(query, count) });
  }),
);
router.get(
  '/:orderId',
  catchAsync(async (req, res) => {
    const order = await OrderService.forReader(currentUser(req), uuidParam(req, 'orderId'));
    send(res, { message: 'Order', data: OrderService.view(order) });
  }),
);
router.get(
  '/:orderId/status-history',
  catchAsync(async (req, res) => {
    const data = await OrderService.history(currentUser(req), uuidParam(req, 'orderId'));
    send(res, { message: 'Status history', data });
  }),
);
router.get(
  '/:orderId/payments',
  catchAsync(async (req, res) => {
    const data = await PaymentService.listForOrder(currentUser(req), uuidParam(req, 'orderId'));
    send(res, { message: 'Payments', data });
  }),
);
router.post(
  '/:orderId/confirm',
  catchAsync(async (req, res) => {
    const id = uuidParam(req, 'orderId');
    const data = await OrderService.decide(currentUser(req), id, 'CONFIRMED');
    send(res, { message: 'Order confirmed', data });
  }),
);
router.post(
  '/:orderId/reject',
  catchAsync(async (req, res) => {
    const { reason } = reasonSchema.parse(req.body);
    const id = uuidParam(req, 'orderId');
    const data = await OrderService.decide(currentUser(req), id, 'REJECTED', reason);
    send(res, { message: 'Order rejected', data });
  }),
);
router.post(
  '/:orderId/cancel',
  catchAsync(async (req, res) => {
    const { reason } = cancelSchema.parse(req.body ?? {});
    const data = await OrderService.cancel(currentUser(req), uuidParam(req, 'orderId'), reason);
    send(res, { message: 'Order cancelled', data });
  }),
);
router.patch(
  '/:orderId/status',
  catchAsync(async (req, res) => {
    const { status } = statusSchema.parse(req.body);
    const data = await OrderService.advance(currentUser(req), uuidParam(req, 'orderId'), status);
    send(res, { message: 'Order updated', data });
  }),
);
router.post(
  '/:orderId/mark-delivered',
  catchAsync(async (req, res) => {
    const data = await OrderService.markDelivered(currentUser(req), uuidParam(req, 'orderId'));
    send(res, { message: 'Order delivered', data });
  }),
);
router.post(
  '/:orderId/record-delivery-failure',
  catchAsync(async (req, res) => {
    const { reason } = reasonSchema.parse(req.body);
    const id = uuidParam(req, 'orderId');
    const data = await OrderService.deliveryFailed(currentUser(req), id, reason);
    send(res, { message: 'Delivery failure recorded', data });
  }),
);
router.post(
  '/:orderId/pickup-code/resend',
  rateLimit('pickup-code', 10, 900),
  catchAsync(async (req, res) => {
    const data = await OrderService.issuePickupCode(currentUser(req), uuidParam(req, 'orderId'));
    res.set('Cache-Control', 'no-store');
    send(res, { message: 'Show this code at the branch', data });
  }),
);
router.post(
  '/:orderId/verify-pickup',
  rateLimit('verify-pickup', 60, 900),
  catchAsync(async (req, res) => {
    const { code } = pickupSchema.parse(req.body);
    const data = await OrderService.verifyPickup(currentUser(req), uuidParam(req, 'orderId'), code);
    send(res, { message: 'Order handed over', data });
  }),
);

export const OrderRoutes = router;
