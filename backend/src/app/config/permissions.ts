import type { MembershipRole } from '../../generated/prisma/client';

/** Permission sets from section 4.7 of docs/system-architecture.md. Admins have all of them. */
const STAFF = [
  'branch_catalog.view',
  'inventory.view',
  'inventory.adjust.request',
  'goods.receive',
  'transfer.request',
  'transfer.fulfil',
  'pos.use',
  'order.process',
  'payment.collect',
] as const;

const MANAGER = [
  ...STAFF,
  'branch_catalog.manage',
  'catalog.request_change',
  'offer.branch.manage',
  'inventory.adjust.approve',
  'order.cancel',
  'transfer.approve',
  'staff.suspend',
  'analytics.branch.view',
] as const;

const ADMIN = [
  ...MANAGER,
  'business.manage',
  'branch.manage',
  'member.manage',
  'assignment.manage',
  'catalog.manage',
  'offer.global.manage',
  'purchase_order.manage',
  'refund.approve',
  'analytics.business.view',
  'audit.view',
] as const;

export type Permission = (typeof ADMIN)[number];

export const ROLE_PERMISSIONS: Record<MembershipRole, readonly Permission[]> = {
  STAFF,
  MANAGER,
  ADMIN,
};
