import path from "path";
import dotenv from 'dotenv'
import { env } from "process";

const envPath = path.join(process.cwd(), "/.env");

dotenv.config({ path: envPath, quiet: true });

const secret = (name: string) => {
    const value = env[name];
    if (!value || value.length < 16) throw new Error(`${name} must be set (16+ characters)`);
    return value;
};

export default {
    environment: env.ENVIRONMENT,
    database_url: env.DATABASE_URL,
    port: env.PORT,
    frontend_url: env.FRONTEND_URL,
    redis_url: env.REDIS_URL,
    jwt_access_secret: secret('JWT_ACCESS_SECRET'),
    jwt_refresh_secret: secret('JWT_REFRESH_SECRET'),
    // Which business the public storefront belongs to. Empty = the first business.
    store_slug: env.STORE_BUSINESS_SLUG,
    payment: {
        stripe_secret_key: env.STRIPE_SECRET_KEY,
        stripe_webhook_secret: env.STRIPE_WEBHOOK_SECRET,
        // Local test payments without a Stripe account. Ignored in production.
        mock_secret: env.ENVIRONMENT === 'production' ? undefined : env.PAYMENT_MOCK_SECRET,
    },
    ai: { base_url: env.AI_BASE_URL, api_key: env.AI_API_KEY, model: env.AI_MODEL },
}
