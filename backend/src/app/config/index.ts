import path from "path";
import dotenv from 'dotenv'
import { env } from "process";

const envPath = path.join(process.cwd(), "/.env");

dotenv.config({ path: envPath, quiet: true });

export default {
    environment: env.ENVIRONMENT,
    database_url: env.DATABASE_URL,
    port: env.PORT,
    frontend_url: env.FRONTEND_URL
}