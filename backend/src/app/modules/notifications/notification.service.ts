import status from 'http-status';
import { prisma } from '../../lib/prisma';
import { emitToUser } from '../../lib/realtime';
import AppError from '../../utils/appError';
import { type IPaging, pageOf } from '../../utils/paging';

export interface INewNotification {
  businessId: string;
  branchId?: string;
  type: 'ORDER' | 'TRANSFER' | 'STAFF' | 'RETURN' | 'REFUND';
  title: string;
  message: string;
}

/** Order, transfer and staff modules call this AFTER their transaction commits. */
const notify = async (userIds: string[], payload: INewNotification) => {
  for (const userId of new Set(userIds)) {
    const row = await prisma.notification.create({
      data: { ...payload, branchId: payload.branchId ?? null, userId },
    });
    emitToUser(userId, 'notification.created', row);
  }
};

/** Admins of the business plus members assigned to the branch. */
const branchUserIds = async (businessId: string, branchId: string) => {
  const members = await prisma.businessMember.findMany({
    where: {
      businessId,
      status: 'ACTIVE',
      OR: [{ role: 'ADMIN' }, { assignments: { some: { branchId, status: 'ACTIVE' } } }],
    },
  });
  return members.map((m) => m.userId);
};

const list = async (userId: string, paging: IPaging) => {
  const [items, total] = await Promise.all([
    prisma.notification.findMany({ where: { userId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], ...pageOf(paging) }),
    prisma.notification.count({ where: { userId } }),
  ]);
  return { items, total };
};

const unreadCount = (userId: string) =>
  prisma.notification.count({ where: { userId, readAt: null } });

const markRead = async (userId: string, id: string) => {
  const result = await prisma.notification.updateMany({
    where: { id, userId },
    data: { readAt: new Date() },
  });
  if (!result.count) throw new AppError(status.NOT_FOUND, 'Notification not found');
};

const readAll = (userId: string) =>
  prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });

const remove = async (userId: string, id: string) => {
  const result = await prisma.notification.deleteMany({ where: { id, userId } });
  if (!result.count) throw new AppError(status.NOT_FOUND, 'Notification not found');
};

export const NotificationService = {
  notify,
  branchUserIds,
  list,
  unreadCount,
  markRead,
  readAll,
  remove,
};
