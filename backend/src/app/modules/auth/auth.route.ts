import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { rateLimit } from '../../middlewares/rateLimit';
import validateRequest from '../../middlewares/validateRequest';
import { AuthController } from './auth.controller';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendRegistrationSchema,
  resetPasswordSchema,
  verifyRegistrationSchema,
} from './auth.validation';

const router = Router();
const limit = rateLimit('auth', 30, 900);
const registerLimit = rateLimit('auth-register', 5, 900);
const googleLimit = rateLimit('auth-google', 40, 900);
const verifyLimit = rateLimit('auth-register-verify', 10, 300);
const resendLimit = rateLimit('auth-register-resend', 3, 900);
const forgotPasswordLimit = rateLimit('auth-password-reset', 5, 900);
const resetPasswordLimit = rateLimit('auth-password-reset-verify', 10, 300);

router.post('/register', registerLimit, validateRequest(registerSchema), AuthController.register);
router.post(
  '/register/verify',
  verifyLimit,
  validateRequest(verifyRegistrationSchema),
  AuthController.verifyRegistration,
);
router.post(
  '/register/resend',
  resendLimit,
  validateRequest(resendRegistrationSchema),
  AuthController.resendRegistration,
);
router.post(
  '/forgot-password',
  forgotPasswordLimit,
  validateRequest(forgotPasswordSchema),
  AuthController.forgotPassword,
);
router.post(
  '/reset-password',
  resetPasswordLimit,
  validateRequest(resetPasswordSchema),
  AuthController.resetPassword,
);
router.post('/login', limit, validateRequest(loginSchema), AuthController.login);
router.get('/providers', AuthController.providers);
router.get('/google', googleLimit, AuthController.googleStart);
router.get('/google/callback', googleLimit, AuthController.googleCallback);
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
