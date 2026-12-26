import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBranchAccess, requireBranchManagerOrAdmin } from '../../middlewares/requireBranchAccess';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import validateRequest from '../../middlewares/validateRequest';
import { BranchController } from './branch.controller';
import { createAssignmentSchema, createBranchSchema, updateAssignmentSchema, updateBranchSchema } from './branch.validation';
import { InventoryRoutes } from '../inventory/inventory.route';
import { StockTransferRoutes } from '../stock-transfers/stock-transfer.route';
import { ProcurementRoutes } from '../procurement/procurement.route';
import { OrderRoutes } from '../orders/order.route';
import { BranchDeliveryPolicyRoutes } from '../delivery-policies/delivery-policy.route';

const router = Router({ mergeParams: true });
const member = requireBusinessRole('ADMIN', 'MANAGER', 'STAFF');
const admin = requireBusinessRole('ADMIN');

router.get('/branches', requireAuth, member, BranchController.listBranches);
router.post('/branches', requireAuth, admin, validateRequest(createBranchSchema), BranchController.createBranch);
router.get('/branches/:branchId', requireAuth, requireBranchAccess('ADMIN', 'MANAGER', 'STAFF'), BranchController.getBranch);
router.patch('/branches/:branchId', requireAuth, admin, validateRequest(updateBranchSchema), BranchController.updateBranch);
router.post('/branches/:branchId/deactivate', requireAuth, admin, BranchController.deactivateBranch);
router.post('/branches/:branchId/reactivate', requireAuth, admin, BranchController.reactivateBranch);
router.get('/branches/:branchId/assignments', requireAuth, requireBranchAccess('ADMIN', 'MANAGER'), requireBranchManagerOrAdmin, BranchController.listBranchAssignments);
router.post('/branches/:branchId/assignments', requireAuth, admin, validateRequest(createAssignmentSchema), BranchController.createAssignment);

router.get('/branch-assignments/:assignmentId', requireAuth, member, BranchController.getAssignment);
router.patch('/branch-assignments/:assignmentId', requireAuth, admin, validateRequest(updateAssignmentSchema), BranchController.updateAssignment);
router.post('/branch-assignments/:assignmentId/end', requireAuth, admin, BranchController.endAssignment);
router.get('/members/:memberId/assignments', requireAuth, member, BranchController.listMemberAssignments);
router.post('/members/:memberId/suspend', requireAuth, member, BranchController.suspendMember);
router.post('/members/:memberId/reactivate', requireAuth, member, BranchController.reactivateMember);
router.get('/members/:memberId/suspensions', requireAuth, member, BranchController.listSuspensions);
router.use(InventoryRoutes);
router.use(StockTransferRoutes);
router.use(ProcurementRoutes);
router.use(OrderRoutes);
router.use(BranchDeliveryPolicyRoutes);

export const BranchRoutes = router;
