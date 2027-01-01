import status from 'http-status';
import { z } from 'zod';
import type { Prisma } from '../../../generated/prisma/client';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { CustomerService } from '../customers/customer.service';

const PAGE_SIZE = 10;

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
}).strict();

const visible = { status: 'PUBLISHED', deletedAt: null } satisfies Prisma.ProductWhereInput;
const notFound = () => new AppError(status.NOT_FOUND, 'Product not found');

/** Reviews are public, so only the first name and an initial are shown. */
export const shortName = (name: string) => {
  const [first = 'Customer', ...rest] = name.trim().split(/\s+/).filter(Boolean);
  const initial = [...(rest.at(-1) ?? '')][0];
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
};

const list = async (businessSlug: string, productSlug: string, page: number) => {
  const product = await prisma.product.findFirst({ where: { ...visible, slug: productSlug, business: { slug: businessSlug, status: 'ACTIVE' } }, select: { id: true } });
  if (!product) throw notFound();
  const where = { productId: product.id };
  const [summary, rows] = await Promise.all([
    prisma.productReview.aggregate({ where, _avg: { rating: true }, _count: { id: true } }),
    prisma.productReview.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, rating: true, comment: true, updatedAt: true, customer: { select: { name: true } } },
    }),
  ]);
  return {
    average: summary._avg.rating === null ? null : Math.round(summary._avg.rating * 10) / 10,
    count: summary._count.id,
    items: rows.map(({ customer, ...review }) => ({ ...review, name: shortName(customer.name) })),
  };
};

const hasBought = async (customerId: string, productId: string) =>
  (await prisma.order.count({ where: { customerId, orderStatus: 'COMPLETED', items: { some: { variant: { productId } } } } })) > 0;

const mine = async (userId: string, productId: string) => {
  const customer = await CustomerService.ownProfile(userId);
  const [canReview, review] = await Promise.all([
    hasBought(customer.id, productId),
    prisma.productReview.findUnique({ where: { productId_customerId: { productId, customerId: customer.id } }, select: { rating: true, comment: true } }),
  ]);
  return { canReview, review };
};

/** One review per customer and product; saving again replaces it. */
const save = async (userId: string, productId: string, input: z.infer<typeof reviewSchema>) => {
  const customer = await CustomerService.ownProfile(userId);
  const product = await prisma.product.findFirst({ where: { ...visible, id: productId, businessId: customer.businessId }, select: { id: true } });
  if (!product) throw notFound();
  if (!(await hasBought(customer.id, productId))) throw new AppError(status.FORBIDDEN, 'You can review a product after your order for it is completed');
  const data = { rating: input.rating, comment: input.comment || null };
  return prisma.productReview.upsert({
    where: { productId_customerId: { productId, customerId: customer.id } },
    create: { ...data, productId, customerId: customer.id },
    update: data,
    select: { rating: true, comment: true },
  });
};

const remove = async (userId: string, productId: string) => {
  const customer = await CustomerService.ownProfile(userId);
  await prisma.productReview.deleteMany({ where: { productId, customerId: customer.id } });
};

export const ReviewService = { list, mine, save, remove };
