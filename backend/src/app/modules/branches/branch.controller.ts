import httpStatus from 'http-status';
import type { Request } from 'express';
import { currentBusinessMember, currentUser } from '../../middlewares/auth';
import AppError from '../../utils/appError';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { BranchService } from './branch.service';
import { assignmentIdSchema, branchIdSchema, branchListQuerySchema, businessIdSchema, memberIdSchema, reactivateMembershipSchema, suspendMembershipSchema } from './branch.validation';

const businessId = (req: Request) => businessIdSchema.parse(req.params.businessId);
const branchId = (req: Request) => branchIdSchema.parse(req.params.branchId);
const assignmentId = (req: Request) => assignmentIdSchema.parse(req.params.assignmentId);
const memberId = (req: Request) => memberIdSchema.parse(req.params.memberId);
const actor = (req: Request) => ({ userId: currentUser(req).userId, member: currentBusinessMember(req) });

const listBranches = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Branches retrieved successfully', data: await BranchService.listBranches(businessId(req), a.member.id, a.member.role, branchListQuerySchema.parse(req.query)) });
});
const createBranch = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { status: httpStatus.CREATED, message: 'Branch created successfully', data: await BranchService.createBranch(businessId(req), a.userId, a.member.id, req.body) });
});
const getBranch = catchAsync(async (req, res) => send(res, { message: 'Branch retrieved successfully', data: await BranchService.getBranch(businessId(req), branchId(req)) }));
const updateBranch = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Branch updated successfully', data: await BranchService.updateBranch(businessId(req), branchId(req), a.userId, a.member.id, req.body) });
});
const deactivateBranch = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Branch deactivated successfully', data: await BranchService.deactivateBranch(businessId(req), branchId(req), a.userId, a.member.id) });
});
const reactivateBranch = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Branch reactivated successfully', data: await BranchService.reactivateBranch(businessId(req), branchId(req), a.userId, a.member.id) });
});
const listBranchAssignments = catchAsync(async (req, res) => send(res, { message: 'Branch assignments retrieved successfully', data: await BranchService.listBranchAssignments(businessId(req), branchId(req)) }));
const createAssignment = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { status: httpStatus.CREATED, message: 'Branch assignment created successfully', data: await BranchService.createAssignment(businessId(req), branchId(req), a.userId, a.member.id, req.body) });
});
const getAssignment = catchAsync(async (req, res) => {
    const a = actor(req);
    const assignment = await BranchService.canViewAssignment(businessId(req), assignmentId(req), a.member.id, a.member.role);
    send(res, { message: 'Branch assignment retrieved successfully', data: assignment });
});
const updateAssignment = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Branch assignment updated successfully', data: await BranchService.updateAssignment(businessId(req), assignmentId(req), a.userId, a.member.id, req.body) });
});
const endAssignment = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Branch assignment ended successfully', data: await BranchService.endAssignment(businessId(req), assignmentId(req), a.userId, a.member.id) });
});
const listMemberAssignments = catchAsync(async (req, res) => {
    const a = actor(req);
    const id = memberId(req);
    if (a.member.role !== 'ADMIN' && a.member.id !== id) {
        throw new AppError(httpStatus.FORBIDDEN, 'Not allowed to view these assignments');
    }
    send(res, { message: 'Member assignments retrieved successfully', data: await BranchService.listMemberAssignments(businessId(req), id) });
});
const suspendMember = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { status: httpStatus.CREATED, message: 'Member suspension created successfully', data: await BranchService.suspendMember(businessId(req), memberId(req), a.userId, a.member.id, a.member.role, suspendMembershipSchema.parse(req.body)) });
});
const reactivateMember = catchAsync(async (req, res) => {
    const a = actor(req);
    const payload = reactivateMembershipSchema.parse(req.body ?? {});
    send(res, { message: 'Member suspension reactivated successfully', data: await BranchService.reactivateMember(businessId(req), memberId(req), a.userId, a.member.id, a.member.role, payload.branchId) });
});
const listSuspensions = catchAsync(async (req, res) => {
    const a = actor(req);
    send(res, { message: 'Member suspensions retrieved successfully', data: await BranchService.listSuspensions(businessId(req), memberId(req), a.member.id, a.member.role) });
});

export const BranchController = { listBranches, createBranch, getBranch, updateBranch, deactivateBranch, reactivateBranch, listBranchAssignments, createAssignment, getAssignment, updateAssignment, endAssignment, listMemberAssignments, suspendMember, reactivateMember, listSuspensions };
