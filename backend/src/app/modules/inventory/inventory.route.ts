import { Router } from 'express';
import z from 'zod';
import { requireBranchPermission } from '../../lib/access';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import { pageMeta, pageQuery, uuidParam } from '../../utils/request';
import send from '../../utils/sendResponse';
import { InventoryService } from './inventory.service';

const listQuery = pageQuery.extend({ search: z.string().trim().max(100).optional() });
const ledgerQuery = pageQuery.extend({ variantId: z.uuid().optional() });

const router = Router({ mergeParams: true });

router.get(
  '/inventory',
  requireAuth,
  catchAsync(async (req, res) => {
    const query = listQuery.parse(req.query);
    const branchId = uuidParam(req, 'branchId');
    await requireBranchPermission(currentUser(req), 'inventory.view', branchId);
    const { rows, count } = await InventoryService.list(branchId, query);
    send(res, { message: 'Inventory', data: rows, meta: pageMeta(query, count) });
  }),
);
router.get(
  '/inventory/:variantId',
  requireAuth,
  catchAsync(async (req, res) => {
    const branchId = uuidParam(req, 'branchId');
    await requireBranchPermission(currentUser(req), 'inventory.view', branchId);
    const data = await InventoryService.get(branchId, uuidParam(req, 'variantId'));
    send(res, { message: 'Stock', data });
  }),
);
router.get(
  '/inventory-ledger',
  requireAuth,
  catchAsync(async (req, res) => {
    const query = ledgerQuery.parse(req.query);
    const branchId = uuidParam(req, 'branchId');
    await requireBranchPermission(currentUser(req), 'inventory.view', branchId);
    const { rows, count } = await InventoryService.ledger(branchId, query);
    send(res, { message: 'Stock movements', data: rows, meta: pageMeta(query, count) });
  }),
);

/** Mounted at /branches/:branchId */
export const InventoryRoutes = router;
