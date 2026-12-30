import bcrypt from 'bcrypt';
import httpStatus from 'http-status';
import type { Prisma } from '../../../generated/prisma/client.js';
import config from '../../config';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { removeUndefined } from '../../utils/removeUndefined';
import type {
  TAddBusinessAdminPayload,
  TBusinessId,
  TBusinessMemberListQuery,
  TCreateBusinessMemberPayload,
  TUpdateAdminMembershipPayload,
  TUpdateBusinessPayload,
} from './business.interface';

const getBusiness = async (businessId: TBusinessId) => {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
  });

  if (!business) {
    throw new AppError(httpStatus.NOT_FOUND, 'Business not found');
  }

  return business;
};

const lockBusiness = async (tx: Prisma.TransactionClient, businessId: string) => {
  const rows = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM businesses WHERE id = ${businessId}::uuid FOR UPDATE`;
  if (!rows.length) throw new AppError(httpStatus.NOT_FOUND, 'Business not found');
};

const endAssignments = async (tx: Prisma.TransactionClient, memberId: string, at: Date) => {
  const assignments = await tx.branchAssignment.findMany({
    where: { businessMemberId: memberId, status: 'ACTIVE' },
    select: { id: true, activeFrom: true },
  });
  await Promise.all(
    assignments.map((assignment) =>
      tx.branchAssignment.update({
        where: { id: assignment.id },
        data: {
          status: 'ENDED',
          activeTo: assignment.activeFrom > at ? assignment.activeFrom : at,
        },
      }),
    ),
  );
};

const listMembers = async (businessId: string, query: TBusinessMemberListQuery) =>
  prisma.businessMember.findMany({
    where: {
      businessId,
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            user: {
              OR: [
                { name: { contains: query.search, mode: 'insensitive' } },
                { email: { contains: query.search, mode: 'insensitive' } },
              ],
            },
          }
        : {}),
    },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      assignments: true,
    },
    orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
  });

const getMember = async (businessId: string, memberId: string) => {
  const member = await prisma.businessMember.findFirst({
    where: { id: memberId, businessId },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true } },
      assignments: true,
      suspendedMemberships: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!member) throw new AppError(httpStatus.NOT_FOUND, 'Business member not found');
  return member;
};

const updateBusiness = async (
  businessId: TBusinessId,
  payload: TUpdateBusinessPayload,
  actorUserId: string,
  actorMemberId: string,
) =>
  prisma.$transaction(async (tx) => {
    const business = await tx.business.findUnique({
      where: { id: businessId },
      select: { id: true, slug: true },
    });

    if (!business) {
      throw new AppError(httpStatus.NOT_FOUND, 'Business not found');
    }

    if (payload.slug && payload.slug !== business.slug && business.slug === config.store_slug) {
      throw new AppError(
        httpStatus.CONFLICT,
        'The server setting STORE_BUSINESS_SLUG uses this store address, so changing it here would take the online store offline',
      );
    }

    if (payload.slug) {
      const duplicate = await tx.business.findFirst({
        where: { slug: payload.slug, id: { not: businessId } },
        select: { id: true },
      });
      if (duplicate) {
        throw new AppError(httpStatus.CONFLICT, 'A business with this slug already exists');
      }
    }

    const updated = await tx.business.update({
      where: { id: businessId },
      data: removeUndefined(payload),
    });

    await auditLog(tx, {
      businessId,
      actorUserId,
      actorMemberId,
      action: 'BUSINESS_UPDATED',
      entityType: 'Business',
      entityId: businessId,
      metadata: { updatedFields: Object.keys(payload) },
    });

    return updated;
  });

const addAdmin = async (
  businessId: TBusinessId,
  payload: TAddBusinessAdminPayload,
  actorUserId: string,
  actorMemberId: string,
) => {
  return prisma.$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    const user = await tx.user.findUnique({
      where: { email: payload.email },
      select: { id: true, email: true, status: true, deletedAt: true },
    });

    if (user?.status !== 'ACTIVE' || user.deletedAt) {
      throw new AppError(httpStatus.NOT_FOUND, 'User not found');
    }

    const existingMember = await tx.businessMember.findUnique({
      where: { businessId_userId: { businessId, userId: user.id } },
    });

    if (existingMember?.role === 'ADMIN' && existingMember.status === 'ACTIVE') {
      throw new AppError(httpStatus.CONFLICT, 'User is already an active business admin');
    }

    const now = new Date();
    const member = existingMember
      ? await tx.businessMember.update({
          where: { id: existingMember.id },
          data: {
            role: 'ADMIN',
            status: 'ACTIVE',
            joinedAt: now,
            deactivatedAt: null,
            createdById: actorMemberId,
          },
        })
      : await tx.businessMember.create({
          data: {
            businessId,
            userId: user.id,
            role: 'ADMIN',
            status: 'ACTIVE',
            joinedAt: now,
            createdById: actorMemberId,
          },
        });

    await endAssignments(tx, member.id, now);
    await tx.membershipSuspension.updateMany({
      where: { businessMemberId: member.id, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: now },
    });

    await auditLog(tx, {
      businessId,
      actorUserId,
      actorMemberId,
      action: 'BUSINESS_ADMIN_ADDED',
      entityType: 'BusinessMember',
      entityId: member.id,
      metadata: {
        email: user.email,
        previousRole: existingMember?.role ?? null,
        previousStatus: existingMember?.status ?? null,
      },
    });

    return member;
  });
};

const createMember = async (
  businessId: TBusinessId,
  payload: TCreateBusinessMemberPayload,
  actorUserId: string,
  actorMemberId: string,
) => {
  const email = payload.email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(payload.password, 12);

  return prisma.$transaction(async (tx) => {
    await lockBusiness(tx, businessId);

    const existingUser = await tx.user.findUnique({
      where: { email },
      select: { id: true, email: true, status: true, deletedAt: true },
    });

    if (existingUser) {
      const existingMember = await tx.businessMember.findUnique({
        where: { businessId_userId: { businessId, userId: existingUser.id } },
        select: { id: true, role: true, status: true },
      });

      if (existingMember) {
        throw new AppError(
          httpStatus.CONFLICT,
          'A business member with this email already exists for this business',
        );
      }

      throw new AppError(
        httpStatus.CONFLICT,
        'A user with this email already exists. Use the existing admin/member flow instead of creating a new account',
      );
    }

    const now = new Date();
    const user = await tx.user.create({
      data: {
        email,
        name: email.split('@')[0] ?? 'Staff User',
        passwordHash,
        status: 'ACTIVE',
      },
      select: { id: true, email: true, name: true, phone: true, status: true },
    });

    const member = await tx.businessMember.create({
      data: {
        businessId,
        userId: user.id,
        role: payload.role,
        status: 'ACTIVE',
        joinedAt: now,
        createdById: actorMemberId,
      },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, status: true } },
      },
    });

    await auditLog(tx, {
      businessId,
      actorUserId,
      actorMemberId,
      action: 'BUSINESS_MEMBER_CREATED',
      entityType: 'BusinessMember',
      entityId: member.id,
      metadata: { email, role: payload.role },
    });

    return member;
  });
};

const changeAdminRole = async (
  businessId: string,
  memberId: string,
  payload: TUpdateAdminMembershipPayload,
  actorUserId: string,
  actorMemberId: string,
) =>
  prisma.$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    if (memberId === actorMemberId)
      throw new AppError(httpStatus.FORBIDDEN, 'You cannot change your own business membership');
    const member = await tx.businessMember.findFirst({ where: { id: memberId, businessId } });
    if (!member) throw new AppError(httpStatus.NOT_FOUND, 'Business member not found');
    if (member.role !== 'ADMIN')
      throw new AppError(httpStatus.NOT_FOUND, 'Business admin not found');
    if (member.status !== 'ACTIVE')
      throw new AppError(httpStatus.CONFLICT, 'Only an active admin membership can be updated');
    if (member.role === 'ADMIN' && member.status === 'ACTIVE' && payload.role !== 'ADMIN') {
      const activeAdmins = await tx.businessMember.count({
        where: { businessId, role: 'ADMIN', status: 'ACTIVE' },
      });
      if (activeAdmins <= 1)
        throw new AppError(httpStatus.CONFLICT, 'A business must retain at least one active admin');
    }
    if (payload.role === 'ADMIN') {
      await endAssignments(tx, memberId, new Date());
    }
    const updated = await tx.businessMember.update({
      where: { id: memberId },
      data: { role: payload.role },
    });
    await auditLog(tx, {
      businessId,
      actorUserId,
      actorMemberId,
      action: 'BUSINESS_MEMBER_ROLE_CHANGED',
      entityType: 'BusinessMember',
      entityId: memberId,
      metadata: { previousRole: member.role, role: payload.role },
    });
    return updated;
  });

const suspendAdmin = async (
  businessId: string,
  memberId: string,
  reason: string,
  actorUserId: string,
  actorMemberId: string,
) =>
  prisma.$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    if (memberId === actorMemberId)
      throw new AppError(httpStatus.FORBIDDEN, 'You cannot suspend your own business membership');
    const member = await tx.businessMember.findFirst({
      where: { id: memberId, businessId, role: 'ADMIN' },
    });
    if (!member) throw new AppError(httpStatus.NOT_FOUND, 'Business admin not found');
    if (member.status !== 'ACTIVE')
      throw new AppError(httpStatus.CONFLICT, 'Only an active admin can be suspended');
    const activeAdmins = await tx.businessMember.count({
      where: { businessId, role: 'ADMIN', status: 'ACTIVE' },
    });
    if (activeAdmins <= 1)
      throw new AppError(httpStatus.CONFLICT, 'A business must retain at least one active admin');
    const now = new Date();
    const updated = await tx.businessMember.update({
      where: { id: memberId },
      data: { status: 'SUSPENDED' },
    });
    await tx.membershipSuspension.create({
      data: { businessId, businessMemberId: memberId, reason, suspendedById: actorMemberId },
    });
    await endAssignments(tx, memberId, now);
    await auditLog(tx, {
      businessId,
      actorUserId,
      actorMemberId,
      action: 'BUSINESS_ADMIN_SUSPENDED',
      entityType: 'BusinessMember',
      entityId: memberId,
      metadata: { reason },
    });
    return updated;
  });

const reactivateAdmin = async (
  businessId: string,
  memberId: string,
  actorUserId: string,
  actorMemberId: string,
) =>
  prisma.$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    const member = await tx.businessMember.findFirst({
      where: { id: memberId, businessId, role: 'ADMIN' },
    });
    if (!member) throw new AppError(httpStatus.NOT_FOUND, 'Business admin not found');
    if (member.status !== 'SUSPENDED')
      throw new AppError(httpStatus.CONFLICT, 'Only a suspended admin can be reactivated');
    const now = new Date();
    const updated = await tx.businessMember.update({
      where: { id: memberId },
      data: { status: 'ACTIVE', deactivatedAt: null },
    });
    await tx.membershipSuspension.updateMany({
      where: { businessMemberId: memberId, branchId: null, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: now },
    });
    await auditLog(tx, {
      businessId,
      actorUserId,
      actorMemberId,
      action: 'BUSINESS_ADMIN_REACTIVATED',
      entityType: 'BusinessMember',
      entityId: memberId,
    });
    return updated;
  });

const endAdminMembership = async (
  businessId: string,
  memberId: string,
  status: 'DEACTIVATED' | 'REMOVED',
  actorUserId: string,
  actorMemberId: string,
) =>
  prisma.$transaction(async (tx) => {
    await lockBusiness(tx, businessId);
    if (memberId === actorMemberId)
      throw new AppError(httpStatus.FORBIDDEN, 'You cannot change your own business membership');
    const member = await tx.businessMember.findFirst({
      where: { id: memberId, businessId, role: 'ADMIN' },
    });
    if (!member) throw new AppError(httpStatus.NOT_FOUND, 'Business admin not found');
    if (member.status === 'ACTIVE') {
      const activeAdmins = await tx.businessMember.count({
        where: { businessId, role: 'ADMIN', status: 'ACTIVE' },
      });
      if (activeAdmins <= 1)
        throw new AppError(httpStatus.CONFLICT, 'A business must retain at least one active admin');
    }
    const now = new Date();
    const updated = await tx.businessMember.update({
      where: { id: memberId },
      data: { status, deactivatedAt: status === 'DEACTIVATED' ? now : member.deactivatedAt },
    });
    await endAssignments(tx, memberId, now);
    await tx.membershipSuspension.updateMany({
      where: { businessMemberId: memberId, status: 'ACTIVE' },
      data: { status: 'REVOKED', revokedAt: now },
    });
    await auditLog(tx, {
      businessId,
      actorUserId,
      actorMemberId,
      action: status === 'REMOVED' ? 'BUSINESS_ADMIN_REMOVED' : 'BUSINESS_ADMIN_DEACTIVATED',
      entityType: 'BusinessMember',
      entityId: memberId,
    });
    return updated;
  });

export const BusinessService = {
  getBusiness,
  updateBusiness,
  addAdmin,
  createMember,
  listMembers,
  getMember,
  changeAdminRole,
  suspendAdmin,
  reactivateAdmin,
  deactivateAdmin: (
    businessId: string,
    memberId: string,
    actorUserId: string,
    actorMemberId: string,
  ) => endAdminMembership(businessId, memberId, 'DEACTIVATED', actorUserId, actorMemberId),
  removeAdmin: (businessId: string, memberId: string, actorUserId: string, actorMemberId: string) =>
    endAdminMembership(businessId, memberId, 'REMOVED', actorUserId, actorMemberId),
};
