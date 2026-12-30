import httpStatus from 'http-status';
import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import type { IAuthUser } from '../../middlewares/auth';
import type {
    TBranchListQuery, TCreateAssignmentPayload, TCreateBranchPayload, TSuspendMembershipPayload,
    TUpdateAssignmentPayload, TUpdateBranchPayload,
} from './branch.validation';

const notFound = (message: string) => new AppError(httpStatus.NOT_FOUND, message);
const conflict = (message: string) => new AppError(httpStatus.CONFLICT, message);

const lockBusiness = async (tx: Prisma.TransactionClient, businessId: string) => {
    const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM businesses WHERE id = ${businessId}::uuid FOR UPDATE`;
    if (!rows.length) throw notFound('Business not found');
};

const ensureBranch = async (tx: Prisma.TransactionClient, businessId: string, branchId: string, includeInactive = false) => {
    const branch = await tx.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null, ...(includeInactive ? {} : { status: 'ACTIVE' }) } });
    if (!branch) throw notFound('Branch not found');
    return branch;
};

const ensureMember = async (tx: Prisma.TransactionClient, businessId: string, memberId: string) => {
    const member = await tx.businessMember.findFirst({ where: { id: memberId, businessId } });
    if (!member) throw notFound('Business member not found');
    return member;
};

const endBranchAssignments = async (tx: Prisma.TransactionClient, branchId: string, at: Date) => {
    const assignments = await tx.branchAssignment.findMany({ where: { branchId, status: 'ACTIVE' }, select: { id: true, activeFrom: true } });
    await Promise.all(assignments.map((assignment) => tx.branchAssignment.update({
        where: { id: assignment.id },
        data: { status: 'ENDED', activeTo: assignment.activeFrom > at ? assignment.activeFrom : at },
    })));
};

const endMemberAssignments = async (tx: Prisma.TransactionClient, memberId: string, at: Date) => {
    const assignments = await tx.branchAssignment.findMany({ where: { businessMemberId: memberId, status: 'ACTIVE' }, select: { id: true, activeFrom: true } });
    await Promise.all(assignments.map((assignment) => tx.branchAssignment.update({
        where: { id: assignment.id },
        data: { status: 'ENDED', activeTo: assignment.activeFrom > at ? assignment.activeFrom : at },
    })));
};

const listBranches = async (businessId: string, memberId: string, role: string, query: TBranchListQuery) => {
    if (role !== 'ADMIN' && query.status === 'INACTIVE') return [];
    const now = new Date();
    const where: Prisma.BranchWhereInput = {
        businessId,
        deletedAt: null,
        ...(role === 'ADMIN' && query.status ? { status: query.status } : {}),
        ...(query.search ? { OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { code: { contains: query.search, mode: 'insensitive' } },
        ] } : {}),
        ...(role === 'ADMIN' ? {} : {
            status: 'ACTIVE',
            assignments: { some: { businessMemberId: memberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] } },
        }),
    };
    const branches = await prisma.branch.findMany({ where, orderBy: [{ name: 'asc' }, { code: 'asc' }] });
    if (role === 'ADMIN') return branches;
    const suspensions = await prisma.membershipSuspension.findMany({
        where: { businessMemberId: memberId, status: 'ACTIVE', startsAt: { lte: now }, AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] },
        select: { branchId: true },
    });
    const blocked = new Set(suspensions.map((suspension) => suspension.branchId));
    return branches.filter((branch) => !blocked.has(null) && !blocked.has(branch.id));
};

const createBranch = async (businessId: string, actorUserId: string, actorMemberId: string, payload: TCreateBranchPayload) =>
    prisma.$transaction(async (tx) => {
        await lockBusiness(tx, businessId);
        if (await tx.branch.findFirst({ where: { businessId, code: payload.code }, select: { id: true } })) throw conflict('A branch with this code already exists');
        const branch = await tx.branch.create({ data: {
            businessId, name: payload.name, code: payload.code,
            ...(payload.address !== undefined ? { address: payload.address } : {}),
            ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
            ...(payload.deliveryCoverage !== undefined ? { deliveryCoverage: payload.deliveryCoverage === null ? Prisma.DbNull : payload.deliveryCoverage as Prisma.InputJsonValue } : {}),
        } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, branchId: branch.id, action: 'BRANCH_CREATED', entityType: 'Branch', entityId: branch.id });
        return branch;
    });

const getBranch = async (businessId: string, branchId: string) => {
    const branch = await prisma.branch.findFirst({ where: { id: branchId, businessId, deletedAt: null } });
    if (!branch) throw notFound('Branch not found');
    return branch;
};

const updateBranch = async (businessId: string, branchId: string, actorUserId: string, actorMemberId: string, payload: TUpdateBranchPayload) =>
    prisma.$transaction(async (tx) => {
        await lockBusiness(tx, businessId);
        await ensureBranch(tx, businessId, branchId, true);
        if (payload.code && await tx.branch.findFirst({ where: { businessId, code: payload.code, id: { not: branchId } }, select: { id: true } })) throw conflict('A branch with this code already exists');
        const branch = await tx.branch.update({ where: { id: branchId, businessId }, data: {
            ...(payload.name !== undefined ? { name: payload.name } : {}),
            ...(payload.code !== undefined ? { code: payload.code } : {}),
            ...(payload.address !== undefined ? { address: payload.address } : {}),
            ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
            ...(payload.deliveryCoverage !== undefined ? { deliveryCoverage: payload.deliveryCoverage === null ? Prisma.DbNull : payload.deliveryCoverage as Prisma.InputJsonValue } : {}),
        } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, branchId, action: 'BRANCH_UPDATED', entityType: 'Branch', entityId: branchId, metadata: { updatedFields: Object.keys(payload) } });
        return branch;
    });

const setBranchStatus = async (businessId: string, branchId: string, status: 'ACTIVE' | 'INACTIVE', actorUserId: string, actorMemberId: string) =>
    prisma.$transaction(async (tx) => {
        await lockBusiness(tx, businessId);
        const branch = await ensureBranch(tx, businessId, branchId, true);
        if (branch.status === status) throw conflict(`Branch is already ${status.toLowerCase()}`);
        const now = new Date();
        const updated = await tx.branch.update({ where: { id: branchId }, data: { status } });
        if (status === 'INACTIVE') await endBranchAssignments(tx, branchId, now);
        await auditLog(tx, { businessId, actorUserId, actorMemberId, branchId, action: status === 'ACTIVE' ? 'BRANCH_REACTIVATED' : 'BRANCH_DEACTIVATED', entityType: 'Branch', entityId: branchId });
        return updated;
    });

const assignmentOverlap = async (tx: Prisma.TransactionClient, businessId: string, memberId: string, branchId: string, activeFrom: Date, activeTo: Date | null, exceptId?: string) => {
    return tx.branchAssignment.findFirst({
        where: {
            businessId, businessMemberId: memberId, branchId, status: 'ACTIVE',
            ...(exceptId ? { id: { not: exceptId } } : {}),
            ...(activeTo ? { activeFrom: { lt: activeTo } } : {}),
            AND: [{ OR: [{ activeTo: null }, { activeTo: { gt: activeFrom } }] }],
        }, select: { id: true },
    });
};

const listBranchAssignments = async (businessId: string, branchId: string) => {
    await getBranch(businessId, branchId);
    return prisma.branchAssignment.findMany({ where: { businessId, branchId }, include: { businessMember: { include: { user: { select: { id: true, name: true, email: true } } } } }, orderBy: [{ status: 'asc' }, { activeFrom: 'desc' }] });
};

const createAssignment = async (businessId: string, branchId: string, actorUserId: string, actorMemberId: string, payload: TCreateAssignmentPayload) =>
    prisma.$transaction(async (tx) => {
        await lockBusiness(tx, businessId);
        await ensureBranch(tx, businessId, branchId);
        const member = await ensureMember(tx, businessId, payload.businessMemberId);
        if (member.status !== 'ACTIVE' || !['MANAGER', 'STAFF'].includes(member.role)) throw new AppError(httpStatus.BAD_REQUEST, 'Only active Managers and Staff can be assigned to a branch');
        const activeFrom = payload.activeFrom ? new Date(payload.activeFrom) : new Date();
        const activeTo = payload.activeTo ? new Date(payload.activeTo) : null;
        if (activeTo && activeTo <= activeFrom) throw new AppError(httpStatus.BAD_REQUEST, 'Assignment end must be after its start');
        if (await assignmentOverlap(tx, businessId, member.id, branchId, activeFrom, activeTo)) throw conflict('An overlapping active assignment already exists');
        const assignment = await tx.branchAssignment.create({ data: { businessId, businessMemberId: member.id, branchId, status: 'ACTIVE', activeFrom, activeTo, assignedById: actorMemberId } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, branchId, action: 'BRANCH_MEMBER_ASSIGNED', entityType: 'BranchAssignment', entityId: assignment.id, metadata: { businessMemberId: member.id, role: member.role } });
        return assignment;
    });

const getAssignment = async (businessId: string, assignmentId: string) => {
    const assignment = await prisma.branchAssignment.findFirst({ where: { id: assignmentId, businessId }, include: { branch: true, businessMember: { include: { user: { select: { id: true, name: true, email: true } } } } } });
    if (!assignment) throw notFound('Branch assignment not found');
    return assignment;
};

const canViewAssignment = async (businessId: string, assignmentId: string, actorMemberId: string, actorRole: string) => {
    const assignment = await getAssignment(businessId, assignmentId);
    if (actorRole === 'ADMIN' || assignment.businessMemberId === actorMemberId) return assignment;
    if (actorRole === 'MANAGER') {
        const now = new Date();
        const assigned = await prisma.branchAssignment.findFirst({ where: { businessId, branchId: assignment.branchId, businessMemberId: actorMemberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] }, select: { id: true } });
        if (assigned) return assignment;
    }
    throw new AppError(httpStatus.FORBIDDEN, 'Not allowed to view this assignment');
};

const updateAssignment = async (businessId: string, assignmentId: string, actorUserId: string, actorMemberId: string, payload: TUpdateAssignmentPayload) =>
    prisma.$transaction(async (tx) => {
        await lockBusiness(tx, businessId);
        const assignment = await tx.branchAssignment.findFirst({ where: { id: assignmentId, businessId } });
        if (!assignment) throw notFound('Branch assignment not found');
        const activeFrom = payload.activeFrom ? new Date(payload.activeFrom) : assignment.activeFrom;
        const activeTo = payload.activeTo === undefined ? assignment.activeTo : payload.activeTo ? new Date(payload.activeTo) : null;
        const status = payload.status ?? assignment.status;
        if (activeTo && activeTo <= activeFrom) throw new AppError(httpStatus.BAD_REQUEST, 'Assignment end must be after its start');
        if (status === 'ACTIVE') {
            await ensureBranch(tx, businessId, assignment.branchId);
            const member = await ensureMember(tx, businessId, assignment.businessMemberId);
            if (member.status !== 'ACTIVE' || !['MANAGER', 'STAFF'].includes(member.role)) throw conflict('Only active Managers and Staff can hold active assignments');
            if (await assignmentOverlap(tx, businessId, assignment.businessMemberId, assignment.branchId, activeFrom, activeTo, assignmentId)) throw conflict('An overlapping active assignment already exists');
        }
        const updated = await tx.branchAssignment.update({ where: { id: assignmentId }, data: { activeFrom, activeTo, status } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, branchId: assignment.branchId, action: 'BRANCH_ASSIGNMENT_UPDATED', entityType: 'BranchAssignment', entityId: assignmentId, metadata: { updatedFields: Object.keys(payload) } });
        return updated;
    });

const endAssignment = async (businessId: string, assignmentId: string, actorUserId: string, actorMemberId: string) =>
    prisma.$transaction(async (tx) => {
        await lockBusiness(tx, businessId);
        const assignment = await tx.branchAssignment.findFirst({ where: { id: assignmentId, businessId } });
        if (!assignment) throw notFound('Branch assignment not found');
        if (assignment.status !== 'ACTIVE') throw conflict('Assignment has already ended');
        const now = new Date();
        const updated = await tx.branchAssignment.update({ where: { id: assignmentId }, data: { status: 'ENDED', activeTo: assignment.activeFrom > now ? assignment.activeFrom : now } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, branchId: assignment.branchId, action: 'BRANCH_ASSIGNMENT_ENDED', entityType: 'BranchAssignment', entityId: assignmentId });
        return updated;
    });

const listMemberAssignments = async (businessId: string, memberId: string) => {
    const member = await prisma.businessMember.findFirst({ where: { id: memberId, businessId }, select: { id: true } });
    if (!member) throw notFound('Business member not found');
    return prisma.branchAssignment.findMany({ where: { businessId, businessMemberId: memberId }, include: { branch: true }, orderBy: [{ activeFrom: 'desc' }] });
};

const requireManagerCanSuspend = async (tx: Prisma.TransactionClient, businessId: string, actorMemberId: string, targetMemberId: string, branchId: string) => {
    if (actorMemberId === targetMemberId) throw new AppError(httpStatus.FORBIDDEN, 'You cannot suspend your own membership');
    const now = new Date();
    const [actor, target, branch, actorAssignment, targetAssignment, actorSuspension] = await Promise.all([
        tx.businessMember.findFirst({ where: { id: actorMemberId, businessId, status: 'ACTIVE' } }),
        tx.businessMember.findFirst({ where: { id: targetMemberId, businessId, status: 'ACTIVE' } }),
        tx.branch.findFirst({ where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null } }),
        tx.branchAssignment.findFirst({ where: { businessId, branchId, businessMemberId: actorMemberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] } }),
        tx.branchAssignment.findFirst({ where: { businessId, branchId, businessMemberId: targetMemberId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] } }),
        tx.membershipSuspension.findFirst({ where: { businessId, businessMemberId: actorMemberId, status: 'ACTIVE', startsAt: { lte: now }, OR: [{ branchId: null }, { branchId }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }] }, select: { id: true } }),
    ]);
    if (actor?.role !== 'MANAGER' || target?.role !== 'STAFF' || !branch || !actorAssignment || !targetAssignment || actorSuspension) throw new AppError(httpStatus.FORBIDDEN, 'An assigned Manager may suspend only active Staff assigned to the same branch');
};

const suspendMember = async (businessId: string, targetMemberId: string, actorUserId: string, actorMemberId: string, actorRole: string, payload: TSuspendMembershipPayload) =>
    prisma.$transaction(async (tx) => {
        await lockBusiness(tx, businessId);
        if (actorMemberId === targetMemberId) throw new AppError(httpStatus.FORBIDDEN, 'You cannot suspend your own membership');
        const target = await ensureMember(tx, businessId, targetMemberId);
        const isAdmin = actorRole === 'ADMIN';
        if (!isAdmin) {
            if (!payload.branchId || !payload.endsAt) throw new AppError(httpStatus.BAD_REQUEST, 'Assigned Managers must provide a branch and suspension expiry');
            await requireManagerCanSuspend(tx, businessId, actorMemberId, targetMemberId, payload.branchId);
        }
        if (target.status !== 'ACTIVE') throw conflict('Only an active member can be suspended');

        if (payload.endsAt && new Date(payload.endsAt) <= new Date()) throw new AppError(httpStatus.BAD_REQUEST, 'Suspension expiry must be in the future');

        if (payload.branchId) await ensureBranch(tx, businessId, payload.branchId);

        if (!isAdmin && !payload.branchId) throw new AppError(httpStatus.BAD_REQUEST, 'A branch is required for a scoped Manager suspension');

        if (!payload.branchId && payload.endsAt) throw new AppError(httpStatus.BAD_REQUEST, 'Business-wide suspensions are reactivated explicitly and cannot have an automatic expiry');
        
        if (target.role === 'ADMIN' && payload.branchId) throw new AppError(httpStatus.BAD_REQUEST, 'Admin suspensions must apply to the whole business');
        if (target.role === 'ADMIN') {
            const activeAdmins = await tx.businessMember.count({ where: { businessId, role: 'ADMIN', status: 'ACTIVE' } });
            if (activeAdmins <= 1) throw conflict('A business must retain at least one active admin');
        }
        const now = new Date();
        if (payload.branchId && !await tx.branchAssignment.findFirst({ where: { businessId, businessMemberId: targetMemberId, branchId: payload.branchId, status: 'ACTIVE', activeFrom: { lte: now }, OR: [{ activeTo: null }, { activeTo: { gt: now } }] }, select: { id: true } })) {
            throw new AppError(httpStatus.BAD_REQUEST, 'The target member must have an active assignment to the suspended branch');
        }
        const existing = await tx.membershipSuspension.findFirst({ where: { businessMemberId: targetMemberId, branchId: payload.branchId ?? null, status: 'ACTIVE', OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, select: { id: true } });
        if (existing) throw conflict('An active suspension already exists for this scope');
        const suspension = await tx.membershipSuspension.create({ data: { businessId, businessMemberId: targetMemberId, branchId: payload.branchId ?? null, reason: payload.reason, suspendedById: actorMemberId, ...(payload.endsAt ? { endsAt: new Date(payload.endsAt) } : {}) } });
        if (!payload.branchId) {
            await tx.businessMember.update({ where: { id: targetMemberId }, data: { status: 'SUSPENDED' } });
            await endMemberAssignments(tx, targetMemberId, now);
        }
        await auditLog(tx, { businessId, actorUserId, actorMemberId, branchId: payload.branchId ?? null, action: 'BUSINESS_MEMBER_SUSPENDED', entityType: 'BusinessMember', entityId: targetMemberId, metadata: { reason: payload.reason, endsAt: payload.endsAt ?? null } });
        return suspension;
    });

const reactivateMember = async (businessId: string, targetMemberId: string, actorUserId: string, actorMemberId: string, actorRole: string, branchId?: string) =>
    prisma.$transaction(async (tx) => {
        await lockBusiness(tx, businessId);
        if (actorMemberId === targetMemberId) throw new AppError(httpStatus.FORBIDDEN, 'You cannot reactivate your own membership');
        const target = await ensureMember(tx, businessId, targetMemberId);
        if (branchId) {
            if (actorRole !== 'ADMIN') await requireManagerCanSuspend(tx, businessId, actorMemberId, targetMemberId, branchId);
            const active = await tx.membershipSuspension.findFirst({ where: { businessId, businessMemberId: targetMemberId, branchId, status: 'ACTIVE', OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] } });
            if (!active) throw conflict('No active suspension exists for this branch');
            const updated = await tx.membershipSuspension.update({ where: { id: active.id }, data: { status: 'REVOKED', revokedAt: new Date() } });
            await auditLog(tx, { businessId, actorUserId, actorMemberId, branchId, action: 'BUSINESS_MEMBER_REACTIVATED', entityType: 'BusinessMember', entityId: targetMemberId, metadata: { suspensionId: active.id } });
            return updated;
        }
        if (actorRole !== 'ADMIN') throw new AppError(httpStatus.FORBIDDEN, 'Only an Admin may reactivate a business-wide suspension');
        if (target.status !== 'SUSPENDED') throw conflict('Only a suspended member can be reactivated');
        const now = new Date();
        const updated = await tx.businessMember.update({ where: { id: targetMemberId }, data: { status: 'ACTIVE', deactivatedAt: null } });
        await tx.membershipSuspension.updateMany({ where: { businessMemberId: targetMemberId, branchId: null, status: 'ACTIVE' }, data: { status: 'REVOKED', revokedAt: now } });
        await auditLog(tx, { businessId, actorUserId, actorMemberId, action: 'BUSINESS_MEMBER_REACTIVATED', entityType: 'BusinessMember', entityId: targetMemberId });
        return updated;
    });

const listSuspensions = async (businessId: string, memberId: string, actorMemberId: string, actorRole: string) => {
    const target = await prisma.businessMember.findFirst({ where: { id: memberId, businessId }, select: { id: true } });
    if (!target) throw notFound('Business member not found');
    if (actorRole === 'ADMIN') return prisma.membershipSuspension.findMany({ where: { businessId, businessMemberId: target.id }, include: { branch: true, suspendedBy: { include: { user: { select: { id: true, name: true, email: true } } } } }, orderBy: { createdAt: 'desc' } });
    if (actorMemberId !== memberId && actorRole !== 'MANAGER') throw new AppError(httpStatus.FORBIDDEN, 'Not allowed to view suspension history');
    const assignments = await prisma.branchAssignment.findMany({ where: { businessId, businessMemberId: actorMemberId, status: 'ACTIVE' }, select: { branchId: true } });
    const branchIds = assignments.map((assignment) => assignment.branchId);
    return prisma.membershipSuspension.findMany({ where: { businessId, businessMemberId: target.id, branchId: { in: branchIds } }, include: { branch: true }, orderBy: { createdAt: 'desc' } });
};

export const BranchService = {
    listBranches, createBranch, getBranch, updateBranch,
    deactivateBranch: (businessId: string, branchId: string, actorUserId: string, actorMemberId: string) => setBranchStatus(businessId, branchId, 'INACTIVE', actorUserId, actorMemberId),
    reactivateBranch: (businessId: string, branchId: string, actorUserId: string, actorMemberId: string) => setBranchStatus(businessId, branchId, 'ACTIVE', actorUserId, actorMemberId),
    listBranchAssignments, createAssignment, getAssignment, canViewAssignment, updateAssignment, endAssignment, listMemberAssignments,
    suspendMember, reactivateMember, listSuspensions,
};
