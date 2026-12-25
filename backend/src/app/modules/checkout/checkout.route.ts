import { Router } from 'express';
import status from 'http-status';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import { catchAsync } from '../../utils/catchAsync';
import { idempotencyKey } from '../../utils/request';
import send from '../../utils/sendResponse';
import { CheckoutService } from './checkout.service';
import { checkoutSchema } from './checkout.validation';

const router = Router();
router.use(requireAuth);

router.post(
  '/quote',
  rateLimit('quote', 120, 900),
  catchAsync(async (req, res) => {
    const payload = checkoutSchema.parse(req.body);
    const data = await CheckoutService.quote(currentUser(req).userId, payload);
    send(res, { message: 'Quote', data });
  }),
);
router.post(
  '/',
  rateLimit('checkout', 30, 900),
  catchAsync(async (req, res) => {
    const payload = checkoutSchema.parse(req.body);
    const { order, replayed } = await CheckoutService.place(
      currentUser(req).userId,
      payload,
      idempotencyKey(req),
    );
    send(res, {
      status: replayed ? status.OK : status.CREATED,
      message: replayed ? 'Order was already placed' : 'Order placed',
      data: order,
    });
  }),
);

export const CheckoutRoutes = router;
