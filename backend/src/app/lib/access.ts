import status from 'http-status';
import { type Permission, ROLE_PERMISSIONS } from '../config/permissions';
import type { IAuthUser } from '../middlewares/auth';
import AppError from '../utils/appError';
import { prisma } from './prisma';

function requirePermission(auth: IAuthUser, permission: Permission) {
  const member = auth.membership;
  if (!member || !ROLE_PERMISSIONS[member.role].includes(permission)) {
    throw new AppError(status.FORBIDDEN, 'Not allowed');
  }
  return member;
}

/** Business-wide access. Managers and Staff are refused: their permissions apply per branch. */
export function requireBusinessPermission(auth: IAuthUser, permission: Permission) {
  const member = requirePermission(auth, permission);
  if (member.role !== 'ADMIN') throw new AppError(status.FORBIDDEN, 'Not allowed');
  return member;
}

/**
 * Access at one branch. Also proves that the branch belongs to the member's own business,
 * which matters for Admins because they have no branch assignments to check.
 */
export async function requireBranchPermission(
  auth: IAuthUser,
  permission: Permission,
  branchId: string,
) {
  const member = requirePermission(auth, permission);
  const branch = await prisma.branch.findFirst({
    where: {
      id: branchId,
      businessId: member.businessId,
      deletedAt: null,
      business: { status: 'ACTIVE' },
    },
  });
  if (!branch) throw new AppError(status.NOT_FOUND, 'Branch not found');
  if (member.role !== 'ADMIN' && !member.branchIds.includes(branchId)) {
    throw new AppError(status.FORBIDDEN, 'Not allowed for this branch');
  }
  return { member, branch };
}

/** `where` filter for lists: Admins see the business, others only their assigned branches. */
export function branchScope(auth: IAuthUser, permission: Permission) {
  const member = requirePermission(auth, permission);
  return {
    businessId: member.businessId,
    ...(member.role === 'ADMIN' ? {} : { branchId: { in: member.branchIds } }),
  };
}
