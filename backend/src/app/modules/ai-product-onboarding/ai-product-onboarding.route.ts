import { Router } from 'express';
import { currentUser, requireAuth } from '../../middlewares/auth';
import { catchAsync } from '../../utils/catchAsync';
import { pageMeta, readPaging } from '../../utils/paging';
import send from '../../utils/sendResponse';
import { rateLimit } from '../../middlewares/rateLimit';
import { approveDraftSchema, draftIdSchema, draftStatusSchema, onboardingSchema, reviewSchema, updateDraftSchema } from './ai-product-onboarding.validation';
import * as Service from './ai-product-onboarding.service';

const router = Router();
const limiter = rateLimit('ai', 5, 60);
router.post('/ai/product-onboarding', requireAuth, limiter, catchAsync(async (req, res) => {
  const data = await Service.createJob(currentUser(req), onboardingSchema.parse(req.body));
  send(res, { status: 201, message: 'Product onboarding draft created', data });
}));
router.get('/ai/product-onboarding/:jobId', requireAuth, catchAsync(async (req, res) => {
  send(res, { message: 'AI job retrieved', data: await Service.getJob(currentUser(req), draftIdSchema.parse(req.params.jobId)) });
}));
router.get('/product-drafts', requireAuth, catchAsync(async (req, res) => {
  const paging = readPaging(req.query, 100);
  const { items, total } = await Service.listDrafts(currentUser(req), paging, draftStatusSchema.parse(req.query.status));
  send(res, { message: 'Product drafts retrieved', data: items, meta: pageMeta(paging, total) });
}));
router.get('/product-drafts/:draftId', requireAuth, catchAsync(async (req, res) => {
  send(res, { message: 'Product draft retrieved', data: await Service.getDraft(currentUser(req), draftIdSchema.parse(req.params.draftId)) });
}));
router.patch('/product-drafts/:draftId', requireAuth, catchAsync(async (req, res) => {
  send(res, { message: 'Product draft updated', data: await Service.updateDraft(currentUser(req), draftIdSchema.parse(req.params.draftId), updateDraftSchema.parse(req.body)) });
}));
router.post('/product-drafts/:draftId/submit-for-review', requireAuth, catchAsync(async (req, res) => {
  send(res, { message: 'Product draft submitted for review', data: await Service.submitForReview(currentUser(req), draftIdSchema.parse(req.params.draftId)) });
}));
router.post('/product-drafts/:draftId/approve', requireAuth, catchAsync(async (req, res) => {
  const id = draftIdSchema.parse(req.params.draftId);
  const input = approveDraftSchema.parse(req.body);
  send(res, { message: 'Product draft approved and published', data: await Service.reviewDraft(currentUser(req), id, input.note === undefined ? {} : { note: input.note }, input) });
}));
router.post('/product-drafts/:draftId/reject', requireAuth, catchAsync(async (req, res) => {
  const id = draftIdSchema.parse(req.params.draftId);
  const note = reviewSchema.parse(req.body).note;
  send(res, { message: 'Product draft rejected', data: await Service.reviewDraft(currentUser(req), id, note === undefined ? {} : { note }) });
}));

export const AiProductOnboardingRoutes = router;
