import type { RequestHandler } from 'express';
import status from 'http-status';
import config from '../config';
import AppError from '../utils/appError';

/** CSRF protection for cookie sessions: refuse writes from other origins and HTML form posts. */
const originGuard: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin && origin !== config.frontend_url) {
    return next(new AppError(status.FORBIDDEN, 'Origin not allowed'));
  }
  if (Number(req.headers['content-length'] ?? 0) > 0 && !req.is('application/json')) {
    return next(new AppError(status.UNSUPPORTED_MEDIA_TYPE, 'JSON required'));
  }
  next();
};

export default originGuard;
