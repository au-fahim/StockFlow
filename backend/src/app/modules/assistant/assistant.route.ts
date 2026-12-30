import { type Request, Router } from 'express';
import z from 'zod';
import { currentUser, loadAuth, requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import { catchAsync } from '../../utils/catchAsync';
import send from '../../utils/sendResponse';
import { AssistantService } from './assistant.service';

const messageSchema = z.object({ message: z.string().trim().min(1).max(500) });
const id = (req: Request) => z.uuid().parse(req.params.conversationId);
const limit = rateLimit('ai', 15, 60);

const router = Router();

router.post(
  '/customer-assistant',
  limit,
  catchAsync(async (req, res) => {
    const { message } = messageSchema.parse(req.body);
    const token = req.cookies?.accessToken;
    // An expired cookie must not silently turn a signed-in customer into a guest.
    const auth = token || req.cookies?.refreshToken ? await loadAuth(token ?? '') : undefined;
    send(res, { message: 'Reply', data: await AssistantService.reply(message, auth) });
  }),
);
router.get(
  '/conversations',
  requireAuth,
  catchAsync(async (req, res) => {
    const data = await AssistantService.list(currentUser(req).userId);
    send(res, { message: 'Conversations', data });
  }),
);
router.get(
  '/conversations/:conversationId',
  requireAuth,
  catchAsync(async (req, res) => {
    const data = await AssistantService.get(currentUser(req).userId, id(req));
    send(res, { message: 'Conversation', data });
  }),
);
router.post(
  '/conversations/:conversationId/messages',
  requireAuth,
  limit,
  catchAsync(async (req, res) => {
    const { message } = messageSchema.parse(req.body);
    const data = await AssistantService.reply(message, currentUser(req), id(req));
    send(res, { message: 'Reply', data });
  }),
);
router.delete(
  '/conversations/:conversationId',
  requireAuth,
  catchAsync(async (req, res) => {
    await AssistantService.close(currentUser(req).userId, id(req));
    send(res, { message: 'Conversation closed' });
  }),
);

export const AssistantRoutes = router;
