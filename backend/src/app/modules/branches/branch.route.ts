import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { requireBusinessRole } from '../../middlewares/requireBusinessRole';
import validateRequest from '../../middlewares/validateRequest';
import { BranchController } from './branch.controller';
import { createBranchSchema, updateBranchSchema } from './branch.validation';

const router = Router({ mergeParams: true });

router.get(
  '/',
  requireAuth,
  requireBusinessRole('ADMIN', 'MANAGER'),
  BranchController.listBranches,
);
router.get(
  '/:branchId',
  requireAuth,
  requireBusinessRole('ADMIN', 'MANAGER'),
  BranchController.getBranch,
);
router.post(
  '/',
  requireAuth,
  requireBusinessRole('ADMIN'),
  validateRequest(createBranchSchema),
  BranchController.createBranch,
);
router.patch(
  '/:branchId',
  requireAuth,
  requireBusinessRole('ADMIN'),
  validateRequest(updateBranchSchema),
  BranchController.updateBranch,
);
router.delete(
  '/:branchId',
  requireAuth,
  requireBusinessRole('ADMIN'),
  BranchController.deleteBranch,
);

export const BranchRoutes = router;
