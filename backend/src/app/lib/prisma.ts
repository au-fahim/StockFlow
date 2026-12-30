import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import config from '../config/index.js';

const connectionString = config.database_url;

if (!connectionString) {
  throw new Error('DATABASE_URL must be set before importing the Prisma client');
}

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
};

const adapter = new PrismaPg({ connectionString });

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    // Prisma's 5 second default is too short for a remote database; the web proxy gives up after 30.
    transactionOptions: { maxWait: 5_000, timeout: 20_000 },
  });

if (config.environment !== 'production') {
  globalForPrisma.prisma = prisma;
}
