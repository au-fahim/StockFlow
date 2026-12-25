import { randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import config from '../config';
import { type IAuthUser, loadAuth, loadSession } from '../middlewares/auth';
import AppError from '../utils/appError';

export type EventType =
  | 'inventory.updated'
  | 'order.created'
  | 'order.status_updated'
  | 'stock_transfer.requested'
  | 'stock_transfer.updated'
  | 'staff.status_changed'
  | 'membership.assignment_changed';

let io: Server | null = null;

/** The server alone decides the rooms. Clients have no way to ask for one. */
function roomsFor(auth: IAuthUser) {
  const member = auth.membership;
  return [
    `user:${auth.userId}`,
    ...(member?.role === 'ADMIN' ? [`business:${member.businessId}`] : []),
    ...(member && member.role !== 'ADMIN' ? member.branchIds.map((id) => `branch:${id}`) : []),
  ];
}

/** Applies the user's current access. Ended sessions are disconnected. */
async function refreshRooms(socket: Socket) {
  try {
    const rooms = roomsFor(await loadSession(socket.data.userId, socket.data.sessionId));
    for (const room of socket.rooms) {
      if (room !== socket.id && !rooms.includes(room)) await socket.leave(room);
    }
    await socket.join(rooms);
  } catch (error) {
    if (error instanceof AppError) socket.disconnect(true);
    else console.error('Could not refresh socket rooms:', error);
  }
}

/** Call after suspending a member or changing assignments. Otherwise it applies in a minute. */
export async function refreshUserRooms(userId: string) {
  const sockets = [...(io?.sockets.sockets.values() ?? [])];
  await Promise.all(sockets.filter((s) => s.data.userId === userId).map(refreshRooms));
}

export function startRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: config.frontend_url ?? false } });
  io.use((socket, next) => {
    loadAuth(String(socket.handshake.auth?.token ?? ''))
      .then((auth) => {
        socket.data.userId = auth.userId;
        socket.data.sessionId = auth.sessionId;
        return socket.join(roomsFor(auth));
      })
      .then(() => next())
      .catch(() => next(new Error('unauthorized')));
  });
  setInterval(() => {
    for (const socket of io?.sockets.sockets.values() ?? []) void refreshRooms(socket);
  }, 60_000).unref();
  return io;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  io?.to(`user:${userId}`).emit(event, payload);
}

/**
 * Sends a business event to its Admins, the branch team and, when given, one customer.
 * Call it only after the transaction commits. Clients then refetch through REST.
 */
export function emitEvent(
  type: EventType,
  target: { businessId: string; branchId: string; userId?: string | undefined },
  resourceId: string,
  data: Record<string, unknown> = {},
) {
  const rooms = [`business:${target.businessId}`, `branch:${target.branchId}`];
  if (target.userId) rooms.push(`user:${target.userId}`);
  io?.to(rooms).emit(type, {
    eventId: randomUUID(),
    type,
    businessId: target.businessId,
    branchId: target.branchId,
    resourceId,
    occurredAt: new Date().toISOString(),
    data,
  });
}
