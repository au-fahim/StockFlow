import express from 'express';
import cors from 'cors'
import { BusinessRoutes } from './app/modules/business/business.route';
import { CategoryRoutes } from './app/modules/categories/category.route';
import errorHandler from './app/middlewares/globalErrorHandler';
import config from './app/config';
import cookieParser from 'cookie-parser';
import originGuard from './app/middlewares/originGuard';
import { prisma } from './app/lib/prisma';
import { AuthRoutes } from './app/modules/auth/auth.route';
import { CustomerRoutes } from './app/modules/customers/customer.route';
import { NotificationRoutes } from './app/modules/notifications/notification.route';
import { MyOrderRoutes, RefundRoutes, ReturnRoutes } from './app/modules/returns/return.route';
import { AssistantRoutes } from './app/modules/assistant/assistant.route';
import { CheckoutRoutes } from './app/modules/checkout/checkout.route';
import { InventoryRoutes } from './app/modules/inventory/inventory.route';
import { OrderRoutes } from './app/modules/orders/order.route';
import { PaymentRoutes, PaymentWebhookRoutes } from './app/modules/payments/payment.route';
import { BranchPosRoutes, PosRoutes } from './app/modules/pos/pos.route';

const app = express();

app.use(
  cors({
    origin: config.frontend_url,
    credentials: true,
  }),
);

app.set('trust proxy', 1);
app.use(cookieParser());
app.use('/api/v1/payments/webhook', PaymentWebhookRoutes);
app.use(originGuard);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.status(200).json({
    status: "ok",
    message: 'Stockflow server is running'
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

app.use(["/api/v1/business", "/api/v1/businesses"], BusinessRoutes);
app.use('/api/v1/businesses/:businessId/categories', CategoryRoutes);
app.use('/api/v1/auth', AuthRoutes);
app.use('/api/v1/me/orders', MyOrderRoutes);
app.use('/api/v1/me', CustomerRoutes);
app.use('/api/v1/notifications', NotificationRoutes);
app.use('/api/v1/returns', ReturnRoutes);
app.use('/api/v1/refunds', RefundRoutes);
app.use('/api/v1/ai', AssistantRoutes);
app.use('/api/v1/branches/:branchId/pos', BranchPosRoutes);
app.use('/api/v1/branches/:branchId', InventoryRoutes);
app.use('/api/v1/pos', PosRoutes);
app.use('/api/v1/checkout', CheckoutRoutes);
app.use('/api/v1/orders', OrderRoutes);
app.use('/api/v1/payments', PaymentRoutes);


app.use(errorHandler)

export default app;
