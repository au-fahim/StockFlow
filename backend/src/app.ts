import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import config from './app/config';
import { prisma } from './app/lib/prisma';
import errorHandler from './app/middlewares/globalErrorHandler';
import originGuard from './app/middlewares/originGuard';
import { AssistantRoutes } from './app/modules/assistant/assistant.route';
import { AuthRoutes } from './app/modules/auth/auth.route';
import { BranchRoutes } from './app/modules/branches/branch.route';
import { BusinessRoutes } from './app/modules/business/business.route';
import { PublicCategoryRoutes } from './app/modules/categories/category.public.route';
import { CategoryRoutes } from './app/modules/categories/category.route';
import { CustomerRoutes } from './app/modules/customers/customer.route';
import { NotificationRoutes } from './app/modules/notifications/notification.route';
import { MyOrderRoutes, RefundRoutes, ReturnRoutes } from './app/modules/returns/return.route';

const app = express();

app.use(
  cors({
    origin: config.frontend_url,
    credentials: true,
  }),
);

app.set('trust proxy', 1);
app.use(cookieParser());
app.use(originGuard);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Stockflow server is running',
  });
});

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});
app.get('/ready', (_req, res) => {
  prisma.$queryRaw`SELECT 1`
    .then(() => res.status(200).json({ status: 'ok' }))
    .catch(() => res.status(503).json({ status: 'unavailable' }));
});

app.use(['/api/v1/business', '/api/v1/businesses'], BusinessRoutes);
app.use('/api/v1/categories', PublicCategoryRoutes);
app.use('/api/v1/businesses/:businessId/categories', CategoryRoutes);
app.use('/api/v1/businesses/:businessId/branches', BranchRoutes);
app.use('/api/v1/auth', AuthRoutes);
app.use('/api/v1/me/orders', MyOrderRoutes);
app.use('/api/v1/me', CustomerRoutes);
app.use('/api/v1/notifications', NotificationRoutes);
app.use('/api/v1/returns', ReturnRoutes);
app.use('/api/v1/refunds', RefundRoutes);
app.use('/api/v1/ai', AssistantRoutes);

app.use(errorHandler);

export default app;
