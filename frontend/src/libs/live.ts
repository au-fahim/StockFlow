import { io, type Socket } from 'socket.io-client';
import { api } from '@/libs/api';

/** Status changes, plus payments, expiry and returns, which arrive as notifications. */
export const ORDER_EVENTS = ['order.updated', 'notification.created'];

const RETRY_MS = 10_000;
let socket: Socket | null = null;
let users = 0;

/** One connection per page, through the website's own address so no extra setting is needed. */
const connect = () => {
  const live = io({
    addTrailingSlash: false,
    auth: (send) => { api<{ token: string }>('/auth/socket-token').then(send).catch(() => send({})); },
  });
  // Socket.IO gives up when the server refuses a sign-in, for example while a session is being renewed.
  live.on('connect_error', () => {
    if (!live.active) setTimeout(() => { if (socket === live) live.connect(); }, RETRY_MS);
  });
  return live;
};

/** Runs the handler on each event, and after every (re)connection because events may have been missed. */
export function onLive(events: string[], handler: () => void) {
  const live = (socket ??= connect());
  const names = ['connect', ...events];
  users += 1;
  names.forEach((name) => live.on(name, handler));
  return () => {
    names.forEach((name) => live.off(name, handler));
    users -= 1;
    if (users) return;
    live.disconnect();
    socket = null;
  };
}
