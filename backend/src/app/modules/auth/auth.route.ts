import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import validateRequest from '../../middlewares/validateRequest';
import { AuthController } from './auth.controller';
import { changePasswordSchema, loginSchema, registerSchema } from './auth.validation';

const router = Router();
const limit = rateLimit('auth', 30, 900);

router.post('/register', limit, validateRequest(registerSchema), AuthController.register);
router.post('/login', limit, validateRequest(loginSchema), AuthController.login);
router.post('/refresh', AuthController.refresh);
router.post('/logout', AuthController.logout);
router.get('/me', requireAuth, AuthController.me);
router.get('/socket-token', requireAuth, AuthController.socketToken);
router.get('/sessions', requireAuth, AuthController.sessions);
router.delete('/sessions/:sessionId', requireAuth, AuthController.endSession);
router.post(
  '/change-password',
  requireAuth,
  limit,
  validateRequest(changePasswordSchema),
  AuthController.changePassword,
);

export const AuthRoutes = router;
