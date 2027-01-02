import { type Request, Router } from 'express';
import status from 'http-status';
import z from 'zod';
import { currentUser, requireAuth } from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { catchAsync } from '../../utils/catchAsync';
import { pageMeta, readPaging } from '../../utils/paging';
import send from '../../utils/sendResponse';
import { ReturnService } from './return.service';
import { createReturnSchema, inspectSchema, myOrdersFilterSchema, noteSchema, portalFilterSchema, refundCreateSchema, refundResolveSchema } from './return.validation';

const param = (req: Request, name: string) => z.uuid().parse(req.params[name]);

const router = Router();
router.use(requireAuth);

router.post(
  '/',
  validateRequest(createReturnSchema),
  catchAsync(async (req, res) => {
    const data = await ReturnService.create(currentUser(req).userId, req.body);
    send(res, { status: status.CREATED, message: 'Return requested', data });
  }),
);
router.get(
  '/',
  catchAsync(async (req, res) => {
    const paging = readPaging(req.query, 100);
    const { businessId } = portalFilterSchema.parse(req.query);
    const { items, total } = await ReturnService.list(currentUser(req), paging, { mine: req.query.mine === 'true', businessId });
    send(res, { message: 'Returns', data: items, meta: pageMeta(paging, total) });
  }),
);
router.get(
  '/:returnId',
  catchAsync(async (req, res) => {
    const data = await ReturnService.get(currentUser(req), param(req, 'returnId'));
    send(res, { message: 'Return', data });
  }),
);
router.post(
  '/:returnId/inspect',
  validateRequest(inspectSchema),
  catchAsync(async (req, res) => {
    await ReturnService.inspect(currentUser(req), param(req, 'returnId'), req.body);
    send(res, { message: 'Inspection saved' });
  }),
);
router.post(
  '/:returnId/approve',
  catchAsync(async (req, res) => {
    await ReturnService.approve(currentUser(req), param(req, 'returnId'));
    send(res, { message: 'Return approved' });
  }),
);
router.post(
  '/:returnId/reject',
  validateRequest(noteSchema),
  catchAsync(async (req, res) => {
    await ReturnService.reject(currentUser(req), param(req, 'returnId'), req.body.note);
    send(res, { message: 'Return rejected' });
  }),
);
router.post(
  '/:returnId/complete',
  catchAsync(async (req, res) => {
    await ReturnService.complete(currentUser(req), param(req, 'returnId'));
    send(res, { message: 'Return completed' });
  }),
);

export const ReturnRoutes = router;

export const RefundRoutes = Router();
RefundRoutes.use(requireAuth);
RefundRoutes.post(
  '/',
  validateRequest(refundCreateSchema),
  catchAsync(async (req, res) => {
    const data = await ReturnService.createRefund(currentUser(req), req.body.paymentId, req.body.amount, req.body.reason);
    send(res, { status: status.CREATED, message: 'Refund request created', data });
  }),
);
RefundRoutes.get(
  '/',
  catchAsync(async (req, res) => {
    const paging = readPaging(req.query, 100);
    const { items, total } = await ReturnService.listRefunds(currentUser(req), paging, portalFilterSchema.parse(req.query).businessId);
    send(res, { message: 'Refunds', data: items, meta: pageMeta(paging, total) });
  }),
);
RefundRoutes.get(
  '/:refundId',
  catchAsync(async (req, res) => {
    send(res, { message: 'Refund retrieved', data: await ReturnService.getRefund(currentUser(req), param(req, 'refundId')) });
  }),
);
const actions = {
  approve: ['PENDING', 'APPROVED'],
  reject: ['PENDING', 'REJECTED'],
  process: ['APPROVED', 'COMPLETED'],
} as const;
for (const [action, [from, to]] of Object.entries(actions)) {
  RefundRoutes.post(
    `/:refundId/${action}`,
    catchAsync(async (req, res) => {
      const result = await ReturnService.moveRefund(currentUser(req), param(req, 'refundId'), from, to);
      send(res, { message: `Refund ${result.toLowerCase()}`, data: { status: result } });
    }),
  );
}
RefundRoutes.post(
  '/:refundId/resolve',
  validateRequest(refundResolveSchema),
  catchAsync(async (req, res) => {
    const result = await ReturnService.resolveRefund(currentUser(req), param(req, 'refundId'), req.body.sent);
    send(res, { message: 'Refund result recorded', data: { status: result } });
  }),
);

/** Customer's own orders and cancellation. Order placement stays in the orders module. */
export const MyOrderRoutes = Router();
MyOrderRoutes.use(requireAuth);
MyOrderRoutes.get(
  '/',
  catchAsync(async (req, res) => {
    const paging = readPaging(req.query, 50);
    const { items, total } = await ReturnService.myOrders(currentUser(req).userId, paging, myOrdersFilterSchema.parse(req.query).orderNumber);
    send(res, { message: 'My orders', data: items, meta: pageMeta(paging, total) });
  }),
);
MyOrderRoutes.get(
  '/:orderId',
  catchAsync(async (req, res) => {
    send(res, { message: 'My order', data: await ReturnService.myOrder(currentUser(req).userId, param(req, 'orderId')) });
  }),
);
MyOrderRoutes.post(
  '/:orderId/cancel',
  catchAsync(async (req, res) => {
    await ReturnService.cancelOrder(currentUser(req).userId, param(req, 'orderId'));
    send(res, { message: 'Order cancelled' });
  }),
);
