import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBranchAccess } from '../../middlewares/requireBranchAccess';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import { InventoryController } from './inventory.controller';

const router = Router({ mergeParams: true });
const member = requireBusinessRole('ADMIN', 'MANAGER', 'STAFF');

router.get('/branches/:branchId/inventory', requireAuth, requireBranchAccess('ADMIN', 'MANAGER', 'STAFF'), InventoryController.listBranchInventory);
router.get('/branches/:branchId/inventory/:variantId', requireAuth, requireBranchAccess('ADMIN', 'MANAGER', 'STAFF'), InventoryController.getBranchInventory);
router.get('/branches/:branchId/inventory-ledger', requireAuth, requireBranchAccess('ADMIN', 'MANAGER', 'STAFF'), InventoryController.listLedger);

router.get('/inventory/variants/:variantId/availability', requireAuth, member, InventoryController.getAvailability);
router.post('/stock-adjustment-requests', requireAuth, member, InventoryController.createAdjustment);
router.get('/stock-adjustment-requests', requireAuth, member, InventoryController.listAdjustments);
router.get('/stock-adjustment-requests/:requestId', requireAuth, member, InventoryController.getAdjustment);
router.post('/stock-adjustment-requests/:requestId/approve', requireAuth, requireBusinessRole('ADMIN', 'MANAGER'), InventoryController.approveAdjustment);
router.post('/stock-adjustment-requests/:requestId/reject', requireAuth, requireBusinessRole('ADMIN', 'MANAGER'), InventoryController.rejectAdjustment);

export const InventoryRoutes = router;
