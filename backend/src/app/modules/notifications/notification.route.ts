import { Router } from 'express';
import z from 'zod';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import { pageMeta, readPaging } from '../../utils/paging';
import send from '../../utils/sendResponse';
import { NotificationService } from './notification.service';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  catchAsync(async (req, res) => {
    const paging = readPaging(req.query, 20);
    const { items, total } = await NotificationService.list(currentUser(req).userId, paging);
    send(res, { message: 'Notifications', data: items, meta: pageMeta(paging, total) });
  }),
);
router.get(
  '/unread-count',
  catchAsync(async (req, res) => {
    const count = await NotificationService.unreadCount(currentUser(req).userId);
    send(res, { message: 'Unread count', data: { count } });
  }),
);
router.post(
  '/read-all',
  catchAsync(async (req, res) => {
    await NotificationService.readAll(currentUser(req).userId);
    send(res, { message: 'All read' });
  }),
);
router.patch(
  '/:notificationId/read',
  catchAsync(async (req, res) => {
    const id = z.uuid().parse(req.params.notificationId);
    await NotificationService.markRead(currentUser(req).userId, id);
    send(res, { message: 'Marked read' });
  }),
);
router.delete(
  '/:notificationId',
  catchAsync(async (req, res) => {
    const id = z.uuid().parse(req.params.notificationId);
    await NotificationService.remove(currentUser(req).userId, id);
    send(res, { message: 'Removed' });
  }),
);

export const NotificationRoutes = router;
