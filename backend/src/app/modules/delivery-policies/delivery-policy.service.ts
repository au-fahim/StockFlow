import httpStatus from 'http-status';
import { Prisma, type DeliveryAreaType, type MembershipRole } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import type { TCreateDeliveryPolicy, TUpdateDeliveryPolicy } from './delivery-policy.validation';

type Tx = Prisma.TransactionClient;
const notFound = () => new AppError(httpStatus.NOT_FOUND, 'Delivery policy not found');
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);

const normalize = (value: string) => value.trim().toLocaleLowerCase('en');
const dates = (value: { startsAt?: string | Date | null | undefined; endsAt?: string | Date | null | undefined }): { startsAt: Date | null; endsAt: Date | null } => ({
  startsAt: value.startsAt ? value.startsAt instanceof Date ? value.startsAt : new Date(value.startsAt) : null,
  endsAt: value.endsAt ? value.endsAt instanceof Date ? value.endsAt : new Date(value.endsAt) : null,
});

const intervalsOverlap = (left: { startsAt: Date | null; endsAt: Date | null }, right: { startsAt: Date | null; endsAt: Date | null }) => {
  const leftStart = left.startsAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  const leftEnd = left.endsAt?.getTime() ?? Number.POSITIVE_INFINITY;
  const rightStart = right.startsAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  const rightEnd = right.endsAt?.getTime() ?? Number.POSITIVE_INFINITY;
  return leftStart < rightEnd && rightStart < leftEnd;
};

const lockScope = async (tx: Tx, businessId: string, branchId: string | null) => {
  if (branchId) await tx.$queryRaw`SELECT id FROM branches WHERE id = ${branchId}::uuid AND business_id = ${businessId}::uuid FOR UPDATE`;
  else await tx.$queryRaw`SELECT id FROM businesses WHERE id = ${businessId}::uuid FOR UPDATE`;
};

const checkOverlap = async (tx: Tx, input: { businessId: string; branchId: string | null; areaType: DeliveryAreaType; areaValue: string | null; startsAt: Date | null; endsAt: Date | null; isActive: boolean }, excludeId?: string) => {
  if (!input.isActive) return;
  const sameKey = await tx.deliveryPolicy.findMany({
    where: { businessId: input.businessId, branchId: input.branchId, areaType: input.areaType, areaValue: input.areaValue, isActive: true, ...(excludeId ? { id: { not: excludeId } } : {}) },
    select: { startsAt: true, endsAt: true },
  });
  if (sameKey.some((existing) => intervalsOverlap(existing, input) && existing.startsAt?.getTime() === input.startsAt?.getTime())) {
    throw conflict('An active policy for this area already has an overlapping schedule with the same start time');
  }
};

const policyOutput = (policy: { fee: { toFixed(digits: number): string } } & Record<string, unknown>) => ({ ...policy, fee: policy.fee.toFixed(2) });

const listBusinessPolicies = async (businessId: string) => {
  const policies = await prisma.deliveryPolicy.findMany({ where: { businessId }, include: { branch: { select: { id: true, name: true, code: true } } }, orderBy: [{ branchId: 'asc' }, { areaType: 'desc' }, { areaValue: 'asc' }, { startsAt: 'desc' }] });
  return policies.map(policyOutput);
};

const listBranchPolicies = async (businessId: string, branchId: string) => {
  const policies = await prisma.deliveryPolicy.findMany({ where: { businessId, branchId }, orderBy: [{ areaType: 'desc' }, { areaValue: 'asc' }, { startsAt: 'desc' }] });
  return policies.map(policyOutput);
};

const createPolicy = async (businessId: string, actorMemberId: string, actorRole: MembershipRole, payload: TCreateDeliveryPolicy, forcedBranchId?: string) => {
  const branchId = forcedBranchId ?? payload.branchId ?? null;
  if (actorRole !== 'ADMIN' && !branchId) throw new AppError(httpStatus.FORBIDDEN, 'Managers can manage delivery policies only for assigned branches');
  const areaValue = payload.areaType === 'ALL' ? null : payload.areaValue ? normalize(payload.areaValue) : null;
  if (payload.areaType !== 'ALL' && !areaValue) throw new AppError(httpStatus.BAD_REQUEST, 'An area value is required for this area type');
  const scheduled = dates(payload);
  return prisma.$transaction(async (tx) => {
    await lockScope(tx, businessId, branchId);
    if (branchId) {
      const branch = await tx.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null }, select: { id: true } });
      if (!branch) throw notFound();
    }
    await checkOverlap(tx, { businessId, branchId, areaType: payload.areaType, areaValue, ...scheduled, isActive: payload.isActive });
    const policy = await tx.deliveryPolicy.create({ data: { businessId, branchId, name: payload.name, areaType: payload.areaType, areaValue, fee: new Prisma.Decimal(payload.fee), isActive: payload.isActive, ...scheduled, createdById: actorMemberId }, include: { branch: { select: { id: true, name: true, code: true } } } });
    await auditLog(tx, { businessId, ...(branchId ? { branchId } : {}), actorMemberId, action: 'DELIVERY_POLICY_CREATED', entityType: 'DeliveryPolicy', entityId: policy.id, metadata: { name: policy.name, areaType: policy.areaType, areaValue: policy.areaValue, fee: policy.fee.toFixed(2) } });
    return policyOutput(policy);
  });
};

const updatePolicy = async (businessId: string, policyId: string, actorMemberId: string, actorRole: MembershipRole, payload: TUpdateDeliveryPolicy, forcedBranchId?: string) => prisma.$transaction(async (tx) => {
  const existing = await tx.deliveryPolicy.findFirst({ where: { id: policyId, businessId } });
  if (!existing) throw notFound();
  if (forcedBranchId && existing.branchId !== forcedBranchId) throw notFound();
  if (actorRole !== 'ADMIN' && !existing.branchId) throw new AppError(httpStatus.FORBIDDEN, 'Managers cannot change business-wide delivery policies');
  const areaType = payload.areaType ?? existing.areaType;
  const areaValue = areaType === 'ALL' ? null : payload.areaValue !== undefined ? (payload.areaValue ? normalize(payload.areaValue) : null) : existing.areaValue;
  if (areaType !== 'ALL' && !areaValue) throw new AppError(httpStatus.BAD_REQUEST, 'An area value is required for this area type');
  const scheduled = dates({ startsAt: payload.startsAt !== undefined ? payload.startsAt : existing.startsAt?.toISOString() ?? null, endsAt: payload.endsAt !== undefined ? payload.endsAt : existing.endsAt?.toISOString() ?? null });
  await lockScope(tx, businessId, existing.branchId);
  await checkOverlap(tx, { businessId, branchId: existing.branchId, areaType, areaValue, ...scheduled, isActive: payload.isActive ?? existing.isActive }, existing.id);
  const policy = await tx.deliveryPolicy.update({ where: { id: existing.id }, data: { ...(payload.name !== undefined ? { name: payload.name } : {}), areaType, areaValue, ...(payload.fee !== undefined ? { fee: new Prisma.Decimal(payload.fee) } : {}), ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}), ...scheduled, updatedById: actorMemberId }, include: { branch: { select: { id: true, name: true, code: true } } } });
  await auditLog(tx, { businessId, ...(existing.branchId ? { branchId: existing.branchId } : {}), actorMemberId, action: 'DELIVERY_POLICY_UPDATED', entityType: 'DeliveryPolicy', entityId: policy.id, metadata: { updatedFields: Object.keys(payload) } });
  return policyOutput(policy);
});

const deactivatePolicy = async (businessId: string, policyId: string, actorMemberId: string, actorRole: MembershipRole, forcedBranchId?: string) => {
  const existing = await prisma.deliveryPolicy.findFirst({ where: { id: policyId, businessId }, select: { id: true, branchId: true } });
  if (!existing || (forcedBranchId && existing.branchId !== forcedBranchId)) throw notFound();
  if (actorRole !== 'ADMIN' && !existing.branchId) throw new AppError(httpStatus.FORBIDDEN, 'Managers cannot change business-wide delivery policies');
  if (!existing.branchId && actorRole !== 'ADMIN') throw new AppError(httpStatus.FORBIDDEN, 'Admin access required');
  return updatePolicy(businessId, policyId, actorMemberId, actorRole, { isActive: false }, forcedBranchId);
};

const resolveDeliveryFee = async (businessId: string, branchId: string, address: { city: string; region: string | null; postalCode: string | null }, db: Tx | typeof prisma = prisma) => {
  const now = new Date();
  const policies = await db.deliveryPolicy.findMany({
    where: { businessId, isActive: true, OR: [{ branchId }, { branchId: null }], AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
  });
  const candidates = policies.filter((policy) => {
    if (policy.areaType === 'ALL') return true;
    const target = policy.areaValue ? normalize(policy.areaValue) : '';
    if (policy.areaType === 'CITY') return normalize(address.city) === target;
    if (policy.areaType === 'REGION') return Boolean(address.region) && normalize(address.region ?? '') === target;
    return Boolean(address.postalCode) && normalize(address.postalCode ?? '') === target;
  });
  const specificity: Record<DeliveryAreaType, number> = { ALL: 0, REGION: 1, CITY: 2, POSTAL_CODE: 3 };
  candidates.sort((left, right) => Number(right.branchId === branchId) - Number(left.branchId === branchId)
    || specificity[right.areaType] - specificity[left.areaType]
    || (right.startsAt?.getTime() ?? Number.NEGATIVE_INFINITY) - (left.startsAt?.getTime() ?? Number.NEGATIVE_INFINITY));
  const policy = candidates[0];
  if (!policy) throw new AppError(httpStatus.BAD_REQUEST, 'Delivery is not available for this address');
  return { policyId: policy.id, name: policy.name, fee: policy.fee };
};

export const DeliveryPolicyService = { listBusinessPolicies, listBranchPolicies, createPolicy, updatePolicy, deactivatePolicy, resolveDeliveryFee };
