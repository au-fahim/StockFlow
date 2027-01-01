import type { MembershipRole } from '@/types/auth.type';
import type { Branch } from '@/types/business.type';
import type { ReportPeriod } from '@/types/report.type';

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  /** Null for a change to the whole business. */
  branch: Pick<Branch, 'id' | 'name' | 'code'> | null;
  /** Null when the system did it. */
  actorUser: { id: string; name: string } | null;
  actorMember: { id: string; role: MembershipRole } | null;
}

/** What a person can search for. */
export interface AuditSearch extends ReportPeriod {
  /** A part of the action name. */
  action?: string;
  /** The whole name of the record type. */
  entityType?: string;
}

export interface AuditFilters extends AuditSearch {
  page: number;
  limit: number;
  branchId?: string;
}
