import type { Request } from 'express';
import httpStatus from 'http-status';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { BranchService } from './branch.service';
import { branchBusinessIdSchema, branchIdSchema, branchListQuerySchema } from './branch.validation';

const businessIdFrom = (req: Request) => branchBusinessIdSchema.parse(req.params.businessId);
const branchIdFrom = (req: Request) => branchIdSchema.parse(req.params.branchId);

const createBranch = catchAsync(async (req, res) => {
  const branch = await BranchService.createBranch(
    businessIdFrom(req),
    req.body,
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );

  send(res, {
    status: httpStatus.CREATED,
    message: 'Branch Created successfully',
    data: branch,
  });
});

const listBranches = catchAsync(async (req, res) => {
  const branches = await BranchService.listBranches(
    businessIdFrom(req),
    branchListQuerySchema.parse(req.query),
  );

  send(res, {
    message: 'Branches Retrieved successfully',
    data: branches,
  });
});

const getBranch = catchAsync(async (req, res) => {
  const branch = await BranchService.getBranch(businessIdFrom(req), branchIdFrom(req));

  send(res, {
    message: 'Branch Retrieved successfully',
    data: branch,
  });
});

const updateBranch = catchAsync(async (req, res) => {
  const branch = await BranchService.updateBranch(
    businessIdFrom(req),
    branchIdFrom(req),
    req.body,
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );

  send(res, {
    message: 'Branch Updated successfully',
    data: branch,
  });
});

const deleteBranch = catchAsync(async (req, res) => {
  const branch = await BranchService.deleteBranch(
    businessIdFrom(req),
    branchIdFrom(req),
    currentUser(req).userId,
    currentBusinessMember(req).id,
  );

  send(res, {
    message: 'Branch Deleted successfully',
    data: branch,
  });
});

export const BranchController = {
  createBranch,
  listBranches,
  getBranch,
  updateBranch,
  deleteBranch,
};
