import { currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { PaymentService } from './payment.service';
import { orderIdSchema, paymentIdSchema, reconcilePaymentSchema } from './payment.validation';

const getPayment = catchAsync(async (req, res) => send(res, { message: 'Payment retrieved successfully', data: await PaymentService.getPayment(currentUser(req), paymentIdSchema.parse(req.params.paymentId)) }));
const listOrderPayments = catchAsync(async (req, res) => send(res, { message: 'Order payments retrieved successfully', data: await PaymentService.listOrderPayments(currentUser(req), orderIdSchema.parse(req.params.orderId)) }));
const recordCash = catchAsync(async (req, res) => send(res, { message: 'Cash payment recorded successfully', data: await PaymentService.recordCash(currentUser(req), paymentIdSchema.parse(req.params.paymentId)) }));
const verifyOffline = catchAsync(async (req, res) => send(res, { message: 'Offline payment verified successfully', data: await PaymentService.verifyOffline(currentUser(req), paymentIdSchema.parse(req.params.paymentId)) }));
const reconcile = catchAsync(async (req, res) => {
  const payload = reconcilePaymentSchema.parse(req.body);
  send(res, { message: 'Payment reconciled successfully', data: await PaymentService.reconcile(currentUser(req), paymentIdSchema.parse(req.params.paymentId), payload.status, payload.reason) });
});

export const PaymentController = { getPayment, listOrderPayments, recordCash, verifyOffline, reconcile };
