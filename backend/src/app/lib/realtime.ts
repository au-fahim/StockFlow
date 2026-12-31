import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import config from '../config';
import { loadAuth } from '../middlewares/auth';

let io: Server | null = null;

/** Minimal user-room gateway for notifications. SF-107 (Socket.IO gateway) can absorb it. */
// Next.js strips trailing slashes when it forwards /socket.io, so the path has none.
export function startRealtime(server: HttpServer) {
  io = new Server(server, { addTrailingSlash: false, cors: { origin: config.frontend_url ?? false } });
  io.use((socket, next) => {
    loadAuth(String(socket.handshake.auth?.token ?? ''))
      .then((auth) => {
        socket.data.userId = auth.userId;
        next();
      })
      .catch(() => next(new Error('unauthorized')));
  });
  io.on('connection', (socket) => socket.join(`user:${socket.data.userId}`));
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  io?.to(`user:${userId}`).emit(event, payload);
}
