import path from 'node:path';
import dotenv from 'dotenv';
import { env } from 'node:process';
import { z } from 'zod';

const envFile = env.DOTENV_CONFIG_PATH?.trim() || '.env';
const envPath = path.resolve(process.cwd(), envFile);

dotenv.config({ path: envPath, quiet: true });

const production = env.ENVIRONMENT === 'production' || env.NODE_ENV === 'production';

const smtpPortValue = env.SMTP_PORT?.trim();
const smtpPort = smtpPortValue ? Number(smtpPortValue) : undefined;
if (smtpPort !== undefined && (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535)) {
  throw new Error('SMTP_PORT must be a valid port number');
}

const smtpUser = env.SMTP_USER?.trim() || undefined;
const smtpPass = env.SMTP_PASS || undefined;
if (Boolean(smtpUser) !== Boolean(smtpPass)) {
  throw new Error('SMTP_USER and SMTP_PASS must be configured together');
}

const flag = (name: string, fallback: boolean) => {
  const value = env[name]?.trim();
  if (!value) return fallback;
  if (value !== 'true' && value !== 'false') throw new Error(`${name} must be true or false`);
  return value === 'true';
};

const smtpSecure = flag('SMTP_SECURE', smtpPort === 465);
const smtpRequireTls = flag('SMTP_REQUIRE_TLS', false);
if (smtpSecure && smtpRequireTls) {
  throw new Error('SMTP_SECURE and SMTP_REQUIRE_TLS cannot both be true');
}

// MAIL_FROM is canonical; SMTP_FROM is accepted for existing local environments.
const mailFrom = (env.MAIL_FROM || env.SMTP_FROM || '').trim();
const senderAddress = mailFrom.match(/^[^<>]*<([^<>]+)>$/)?.[1] ?? mailFrom;
if (mailFrom && !z.email().safeParse(senderAddress.trim()).success) {
  throw new Error('MAIL_FROM must be a valid sender address');
}

const smtpHost = env.SMTP_HOST?.trim() || undefined;
if (production) {
  if (!smtpHost || !smtpPort || !mailFrom || !env.SMTP_SECURE?.trim()) {
    throw new Error('Production requires SMTP_HOST, SMTP_PORT, SMTP_SECURE, and MAIL_FROM');
  }
  if (
    ['localhost', '127.0.0.1', '::1', 'mailpit'].includes(smtpHost.toLowerCase()) ||
    smtpPort === 1025
  ) {
    throw new Error('Production SMTP must not use local Mailpit settings');
  }
}

const secret = (name: string) => {
  const value = env[name];
  if (!value || value.length < 16) throw new Error(`${name} must be set (16+ characters)`);
  return value;
};

const googleClientId = env.GOOGLE_CLIENT_ID?.trim() || '';
const googleClientSecret = env.GOOGLE_CLIENT_SECRET?.trim() || '';
if (Boolean(googleClientId) !== Boolean(googleClientSecret)) {
  throw new Error('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be configured together');
}

const stripeSecretKey = env.STRIPE_SECRET_KEY?.trim() || '';
if (stripeSecretKey && !/^(sk|rk)_test_/.test(stripeSecretKey) && !production) {
  throw new Error('Use a Stripe test key (sk_test_...) outside production');
}
const sslcommerzStoreId = env.SSLCOMMERZ_STORE_ID?.trim() || '';
const sslcommerzStorePassword = env.SSLCOMMERZ_STORE_PASSWORD?.trim() || '';
if (Boolean(sslcommerzStoreId) !== Boolean(sslcommerzStorePassword)) {
  throw new Error('SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD must be configured together');
}

export default {
  environment: env.ENVIRONMENT,
  database_url: env.DATABASE_URL,
  port: env.PORT,
  frontend_url: env.FRONTEND_URL,
  redis_url: env.REDIS_URL,
  jwt_access_secret: secret('JWT_ACCESS_SECRET'),
  jwt_refresh_secret: secret('JWT_REFRESH_SECRET'),
  smtp: {
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    requireTls: smtpRequireTls,
    user: smtpUser,
    password: smtpPass,
    from: mailFrom || 'StockFlow <no-reply@stockflow.local>',
  },
  // Which business the public storefront belongs to. Empty = the first business.
  store_slug: env.STORE_BUSINESS_SLUG,
  cloudinary: { cloudName: env.CLOUDINARY_CLOUD_NAME?.trim() || '', apiKey: env.CLOUDINARY_API_KEY?.trim() || '', apiSecret: env.CLOUDINARY_API_SECRET?.trim() || '' },
  google: { clientId: googleClientId, clientSecret: googleClientSecret },
  stripe: { secretKey: stripeSecretKey, webhookSecret: env.STRIPE_WEBHOOK_SECRET?.trim() || '' },
  sslcommerz: { storeId: sslcommerzStoreId, storePassword: sslcommerzStorePassword, live: flag('SSLCOMMERZ_LIVE', false) },
  ai: { base_url: env.AI_BASE_URL, api_key: env.AI_API_KEY, model: env.AI_MODEL },
};
