import status from 'http-status';
import config from '../config';
import { prisma } from '../lib/prisma';
import AppError from './appError';

export async function storeBusiness() {
  const business = await prisma.business.findFirst({
    where: { status: 'ACTIVE', ...(config.store_slug ? { slug: config.store_slug } : {}) },
    orderBy: { createdAt: 'asc' },
  });
  if (!business) throw new AppError(status.SERVICE_UNAVAILABLE, 'No store is set up yet');
  return business;
}
