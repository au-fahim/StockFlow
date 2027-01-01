import type { MembershipRole } from '@/types/auth.type';
import type { BranchName } from '@/types/business.type';

export type MemberStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'REMOVED';

interface Person {
  id: string;
  name: string;
  email: string;
}

export interface BranchAssignment {
  id: string;
  businessId: string;
  businessMemberId: string;
  branchId: string;
  status: 'ACTIVE' | 'ENDED';
  activeFrom: string;
  activeTo: string | null;
}

/** An assignment in the list of one member. */
export interface MemberAssignment extends BranchAssignment {
  branch: BranchName;
}

/** An assignment in the list of one branch. */
export interface BranchTeamAssignment extends BranchAssignment {
  businessMember: { id: string; role: MembershipRole; status: MemberStatus; user: Person };
}

export interface BusinessMember {
  id: string;
  businessId: string;
  role: MembershipRole;
  status: MemberStatus;
  joinedAt: string;
  user: Person & { phone: string | null };
  assignments: BranchAssignment[];
}

export interface MemberFilters {
  role?: MembershipRole;
  status?: MemberStatus;
}

export interface Suspension {
  id: string;
  /** Null when the whole business is meant. */
  branchId: string | null;
  reason: string;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  startsAt: string;
  endsAt: string | null;
  revokedAt: string | null;
  branch?: BranchName | null;
  suspendedBy?: { user: { name: string } } | null;
}
