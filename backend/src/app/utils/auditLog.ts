import type { Prisma } from '../../generated/prisma/client.js';

type AuditLogEntry = {
    businessId: string;
    branchId?: string | null;
    actorUserId?: string | null;
    actorMemberId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Prisma.InputJsonValue;
};

export const auditLog = (tx: Prisma.TransactionClient, entry: AuditLogEntry) =>
    tx.auditLog.create({ data: entry });
