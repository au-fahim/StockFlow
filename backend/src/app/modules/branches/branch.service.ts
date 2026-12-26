import httpStatus from 'http-status';
import type { Prisma } from '../../../generated/prisma/client.js';
import { Prisma as PrismaRuntime } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import type {
  TBranchListQuery,
  TCreateBranchPayload,
  TUpdateBranchPayload,
} from './branch.interface';

const notFound = () => new AppError(httpStatus.NOT_FOUND, 'Branch not found');

const managerInclude = {
  assignments: {
    where: {
      status: 'ACTIVE' as const,
      businessMember: { role: 'MANAGER' as const, status: 'ACTIVE' as const },
    },
    include: {
      businessMember: {
        include: { user: { select: { id: true, name: true, email: true, phone: true } } },
      },
    },
    orderBy: { activeFrom: 'desc' as const },
    take: 1,
  },
};

const shape = <
  T extends {
    assignments: Array<{
      businessMember: {
        id: string;
        role: string;
        user: { id: string; name: string; email: string; phone: string | null };
      };
    }>;
  },
>(
  branch: T,
) => {
  const { assignments, ...rest } = branch;
  const assignment = assignments[0];
  return {
    ...rest,
    manager: assignment
      ? {
          memberId: assignment.businessMember.id,
          ...assignment.businessMember.user,
        }
      : null,
  };
};

const ensureCodeAvailable = async (
  tx: Prisma.TransactionClient,
  businessId: string,
  code: string,
  branchId?: string,
) => {
  const duplicate = await tx.branch.findFirst({
    where: { businessId, code, ...(branchId ? { id: { not: branchId } } : {}) },
    select: { id: true },
  });
  if (duplicate) {
    throw new AppError(httpStatus.CONFLICT, 'A branch with this code already exists');
  }
};

const createBranch = async (
  businessId: string,
  payload: TCreateBranchPayload,
  actorUserId: string,
  actorMemberId: string,
) =>
  prisma.$transaction(async (tx) => {
    await ensureCodeAvailable(tx, businessId, payload.code);

    const data: Prisma.BranchUncheckedCreateInput = {
      businessId,
      name: payload.name,
      code: payload.code,
      address: payload.address ?? null,
      phone: payload.phone ?? null,
      ...(payload.deliveryCoverage !== undefined
        ? { deliveryCoverage: payload.deliveryCoverage as Prisma.InputJsonValue }
        : {}),
    };

    const branch = await tx.branch.create({ data, include: managerInclude });

    await auditLog(tx, {
      businessId,
      branchId: branch.id,
      actorUserId,
      actorMemberId,
      action: 'BRANCH_CREATED',
      entityType: 'Branch',
      entityId: branch.id,
      metadata: { name: branch.name, code: branch.code },
    });

    return shape(branch);
  });

const listBranches = async (businessId: string, query: TBranchListQuery) => {
  const branches = await prisma.branch.findMany({
    where: {
      businessId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              { code: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    include: managerInclude,
    orderBy: { name: 'asc' },
  });
  return branches.map(shape);
};

const getBranch = async (businessId: string, branchId: string) => {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, businessId, deletedAt: null },
    include: managerInclude,
  });
  if (!branch) throw notFound();
  return shape(branch);
};

const updateBranch = async (
  businessId: string,
  branchId: string,
  payload: TUpdateBranchPayload,
  actorUserId: string,
  actorMemberId: string,
) =>
  prisma.$transaction(async (tx) => {
    const existing = await tx.branch.findFirst({
      where: { id: branchId, businessId, deletedAt: null },
      select: { id: true },
    });
    if (!existing) throw notFound();

    if (payload.code !== undefined) {
      await ensureCodeAvailable(tx, businessId, payload.code, branchId);
    }

    const data: Prisma.BranchUpdateInput = {};
    if (payload.name !== undefined) data.name = payload.name;
    if (payload.code !== undefined) data.code = payload.code;
    if (Object.hasOwn(payload, 'address')) data.address = payload.address ?? null;
    if (Object.hasOwn(payload, 'phone')) data.phone = payload.phone ?? null;
    if (payload.status !== undefined) data.status = payload.status;
    if (Object.hasOwn(payload, 'deliveryCoverage')) {
      data.deliveryCoverage =
        payload.deliveryCoverage === null
          ? PrismaRuntime.DbNull
          : (payload.deliveryCoverage as Prisma.InputJsonValue);
    }

    const branch = await tx.branch.update({
      where: { id: branchId },
      data,
      include: managerInclude,
    });

    await auditLog(tx, {
      businessId,
      branchId,
      actorUserId,
      actorMemberId,
      action: 'BRANCH_UPDATED',
      entityType: 'Branch',
      entityId: branchId,
      metadata: { updatedFields: Object.keys(payload) },
    });

    return shape(branch);
  });

const deleteBranch = async (
  businessId: string,
  branchId: string,
  actorUserId: string,
  actorMemberId: string,
) =>
  prisma.$transaction(async (tx) => {
    const branch = await tx.branch.findFirst({
      where: { id: branchId, businessId, deletedAt: null },
    });
    if (!branch) throw notFound();

    const [stock, unfinishedOrders] = await Promise.all([
      tx.inventoryBalance.findFirst({
        where: {
          branchId,
          OR: [{ quantityOnHand: { gt: 0 } }, { quantityReserved: { gt: 0 } }],
        },
        select: { id: true },
      }),
      tx.order.findFirst({
        where: {
          branchId,
          orderStatus: {
            notIn: ['COMPLETED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'DELIVERY_FAILED'],
          },
        },
        select: { id: true },
      }),
    ]);

    if (stock || unfinishedOrders) {
      throw new AppError(
        httpStatus.CONFLICT,
        'Branch has stock on hand/reserved or unfinished orders and cannot be deleted',
      );
    }

    const base = `${branch.code}-deleted-${branch.id.slice(0, 8)}`;
    let deletedCode = base;
    let suffix = 2;
    while (
      await tx.branch.findFirst({ where: { businessId, code: deletedCode }, select: { id: true } })
    ) {
      deletedCode = `${base}-${suffix}`;
      suffix += 1;
    }

    const now = new Date();
    const deleted = await tx.branch.update({
      where: { id: branchId },
      data: { deletedAt: now, code: deletedCode },
      include: managerInclude,
    });

    await tx.branchAssignment.updateMany({
      where: { branchId, status: 'ACTIVE' },
      data: { status: 'ENDED', activeTo: now },
    });

    await auditLog(tx, {
      businessId,
      branchId,
      actorUserId,
      actorMemberId,
      action: 'BRANCH_DELETED',
      entityType: 'Branch',
      entityId: branchId,
      metadata: { previousCode: branch.code, deletedCode },
    });

    return shape(deleted);
  });

export const BranchService = {
  createBranch,
  listBranches,
  getBranch,
  updateBranch,
  deleteBranch,
};
