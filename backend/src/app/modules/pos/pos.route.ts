import { Router } from 'express';
import status from 'http-status';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import { idempotencyKey, uuidParam } from '../../utils/request';
import send from '../../utils/sendResponse';
import { PosService } from './pos.service';
import { barcodeParam, cartSchema, saleSchema, searchQuery } from './pos.validation';

/** Mounted at /branches/:branchId/pos */
export const BranchPosRoutes = Router({ mergeParams: true });
BranchPosRoutes.use(requireAuth);
BranchPosRoutes.get(
  '/products',
  catchAsync(async (req, res) => {
    const { search } = searchQuery.parse(req.query);
    const data = await PosService.search(currentUser(req), uuidParam(req, 'branchId'), search);
    send(res, { message: 'Products', data });
  }),
);
BranchPosRoutes.get(
  '/barcode/:barcode',
  catchAsync(async (req, res) => {
    const barcode = barcodeParam.parse(req.params.barcode);
    const data = await PosService.byBarcode(currentUser(req), uuidParam(req, 'branchId'), barcode);
    send(res, { message: 'Product', data });
  }),
);
BranchPosRoutes.post(
  '/cart-validation',
  catchAsync(async (req, res) => {
    const cart = cartSchema.parse(req.body);
    const data = await PosService.validateCart(currentUser(req), uuidParam(req, 'branchId'), cart);
    send(res, { message: data.valid ? 'Cart is valid' : 'Not enough stock', data });
  }),
);

/** Mounted at /pos */
export const PosRoutes = Router();
PosRoutes.use(requireAuth);
PosRoutes.post(
  '/orders',
  catchAsync(async (req, res) => {
    const payload = saleSchema.parse(req.body);
    const { order, replayed } = await PosService.sell(
      currentUser(req),
      payload,
      idempotencyKey(req),
    );
    send(res, {
      status: replayed ? status.OK : status.CREATED,
      message: replayed ? 'Sale was already saved' : 'Sale completed',
      data: order,
    });
  }),
);
PosRoutes.get(
  '/orders/:orderId/receipt',
  catchAsync(async (req, res) => {
    const data = await PosService.receipt(currentUser(req), uuidParam(req, 'orderId'));
    send(res, { message: 'Receipt', data });
  }),
);
