import httpStatus from 'http-status';
import type { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../lib/prisma';
import AppError from '../../utils/appError';
import { auditLog } from '../../utils/auditLog';
import { storeBusiness } from '../../utils/store';
import { returnDays } from '../returns/return.service';
import type { TPickupBranches, TStorefrontListQuery } from './storefront.validation';

const notFound = () => new AppError(httpStatus.NOT_FOUND, 'Storefront resource not found');

const getBusiness = async (businessSlug: string) => {
  const business = await prisma.business.findFirst({
    where: { slug: businessSlug, status: 'ACTIVE' },
    select: { id: true, name: true, slug: true, settings: true },
  });
  if (!business) throw notFound();
  return business;
};

const updateBranding = async (businessId: string, memberId: string, role: 'ADMIN' | 'MANAGER', input: { name: string; logoUrl: string | null; faviconUrl: string | null; description: string; managerMemberIds?: string[]; heroSlides: { id: string; title: string; subtitle: string; imageUrl: string; href: string; ctaLabel: string }[]; promoCards: { id: string; title: string; subtitle: string; imageUrl: string; href: string; ctaLabel: string }[]; homeSections: { highlighted: string[]; trending: string[]; newArrivals: string[]; mostWanted: string[]; hotSelling: string[] } }) => {
  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { id: true, name: true, settings: true } });
  if (!business) throw notFound();
  const settings = (business.settings && typeof business.settings === 'object' && !Array.isArray(business.settings) ? business.settings : {}) as Record<string, unknown>;
  const current = (settings.storefront && typeof settings.storefront === 'object' && !Array.isArray(settings.storefront) ? settings.storefront : {}) as Record<string, unknown>;
  const allowedManagers = Array.isArray(current.managerMemberIds) ? current.managerMemberIds.filter((id): id is string => typeof id === 'string') : [];
  if (role !== 'ADMIN' && !allowedManagers.includes(memberId)) throw new AppError(httpStatus.FORBIDDEN, 'You do not have permission to manage storefront branding');
  let managerMemberIds = allowedManagers;
  if (role === 'ADMIN' && input.managerMemberIds) {
    const managers = await prisma.businessMember.findMany({ where: { id: { in: input.managerMemberIds }, businessId, role: 'MANAGER', status: 'ACTIVE' }, select: { id: true } });
    if (managers.length !== new Set(input.managerMemberIds).size) throw new AppError(httpStatus.BAD_REQUEST, 'Only active managers in this business can be granted storefront access');
    managerMemberIds = managers.map(({ id }) => id);
  }
  const storefront = { ...input, name: input.name.trim(), description: input.description.trim(), managerMemberIds };
  const updatedSettings = { ...settings, storefront };
  const member = await prisma.businessMember.findFirst({ where: { id: memberId, businessId }, select: { userId: true } });
  if (!member) throw new AppError(httpStatus.FORBIDDEN, 'Business membership is not active');
  await prisma.$transaction(async (tx) => {
    await tx.business.update({ where: { id: businessId }, data: { settings: updatedSettings } });
    await auditLog(tx, { businessId, actorUserId: member.userId, actorMemberId: memberId, action: 'STOREFRONT_BRANDING_UPDATED', entityType: 'Business', entityId: businessId, metadata: { managerAccessCount: managerMemberIds.length } });
  });
  return { businessName: business.name, ...storefront };
};

const assertCanManageStorefront = async (businessId: string, memberId: string, role: 'ADMIN' | 'MANAGER') => {
  if (role === 'ADMIN') return;
  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { settings: true } });
  const settings = business?.settings && typeof business.settings === 'object' && !Array.isArray(business.settings) ? business.settings as Record<string, unknown> : {};
  const storefront = settings.storefront && typeof settings.storefront === 'object' && !Array.isArray(settings.storefront) ? settings.storefront as Record<string, unknown> : {};
  const ids = Array.isArray(storefront.managerMemberIds) ? storefront.managerMemberIds : [];
  if (!ids.includes(memberId)) throw new AppError(httpStatus.FORBIDDEN, 'You do not have permission to manage storefront settings');
};

const ensureBranch = async (businessId: string, branchId: string) => {
  const branch = await prisma.branch.findFirst({
    where: { id: branchId, businessId, status: 'ACTIVE', deletedAt: null },
    select: { id: true, name: true, code: true, address: true, phone: true },
  });
  if (!branch) throw notFound();
  return branch;
};

const publicProductWhere = (businessId: string, branchId?: string): Prisma.ProductWhereInput => ({
  businessId,
  status: 'PUBLISHED',
  deletedAt: null,
  category: { status: 'ACTIVE', deletedAt: null },
  variants: { some: { status: 'ACTIVE', deletedAt: null } },
  ...(branchId ? {
    branchProducts: { some: { branchId, status: 'ACTIVE', isAvailable: true } },
  } : {}),
});

const activeBranch = { status: 'ACTIVE', deletedAt: null } satisfies Prisma.BranchWhereInput;

/** Lists leave out products that no open branch sells, because nobody can buy them. */
const listedProductWhere = (businessId: string, branchId?: string): Prisma.ProductWhereInput => ({
  ...publicProductWhere(businessId, branchId),
  ...(branchId ? {} : { branchProducts: { some: { status: 'ACTIVE', isAvailable: true, branch: activeBranch } } }),
});

const productSelect = {
  id: true,
  name: true,
  slug: true,
  sku: true,
  description: true,
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: [{ sortOrder: 'asc' as const }, { id: 'asc' as const }], select: { id: true, variantId: true, url: true, sortOrder: true } },
  variants: {
    where: { status: 'ACTIVE' as const, deletedAt: null },
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      variantName: true,
      attributes: true,
      basePrice: true,
      images: { orderBy: [{ sortOrder: 'asc' as const }, { id: 'asc' as const }], select: { id: true, url: true, sortOrder: true } },
      inventoryBalances: { where: { branch: { status: 'ACTIVE', deletedAt: null } }, select: { branchId: true, quantityOnHand: true, quantityReserved: true, quantityDamaged: true } },
    },
  },
  branchProducts: { where: { status: 'ACTIVE' as const, isAvailable: true, branch: activeBranch }, select: { branchId: true, priceOverride: true } },
} satisfies Prisma.ProductSelect;

type TPriced = {
  basePrice: Prisma.Decimal;
  inventoryBalances: { branchId: string; quantityOnHand: number; quantityReserved: number; quantityDamaged: number }[];
};

/** Price and free stock at one branch or, without a branch, at the cheapest branch that has stock. One order comes from one branch, so stock is never added up. */
const offerOf = (variant: TPriced, sellers: { branchId: string; priceOverride: Prisma.Decimal | null }[], branchId?: string) => {
  const offers = sellers.filter((seller) => !branchId || seller.branchId === branchId).map((seller) => {
    const balance = variant.inventoryBalances.find((item) => item.branchId === seller.branchId);
    return { price: seller.priceOverride ?? variant.basePrice, availableQuantity: balance ? Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged) : 0 };
  });
  const [best] = offers.sort((left, right) => Number(right.availableQuantity > 0) - Number(left.availableQuantity > 0) || left.price.comparedTo(right.price) || right.availableQuantity - left.availableQuantity);
  return best ?? { price: variant.basePrice, availableQuantity: 0 };
};

const shapeProduct = (product: Prisma.ProductGetPayload<{ select: typeof productSelect }>, branchId?: string) => ({
  id: product.id,
  name: product.name,
  slug: product.slug,
  sku: product.sku,
  description: product.description,
  category: product.category,
  images: product.images,
  variants: product.variants.map((variant) => ({
    id: variant.id,
    variantName: variant.variantName,
    attributes: variant.attributes,
    images: variant.images,
    ...offerOf(variant, product.branchProducts, branchId),
  })),
});

const getStorefront = async (businessSlug: string) => {
  const business = await getBusiness(businessSlug);
  const settings = business.settings && typeof business.settings === 'object' && !Array.isArray(business.settings) ? business.settings as Record<string, unknown> : {};
  const storefront = settings.storefront && typeof settings.storefront === 'object' && !Array.isArray(settings.storefront) ? settings.storefront as Record<string, unknown> : {};
  const branches = await prisma.branch.findMany({
    where: { businessId: business.id, status: 'ACTIVE', deletedAt: null },
    select: { id: true, name: true, code: true, address: true, phone: true },
    orderBy: [{ name: 'asc' }, { code: 'asc' }],
  });
  return { id: business.id, name: typeof storefront.name === 'string' ? storefront.name : business.name, slug: business.slug, logoUrl: typeof storefront.logoUrl === 'string' ? storefront.logoUrl : null, faviconUrl: typeof storefront.faviconUrl === 'string' ? storefront.faviconUrl : null, description: typeof storefront.description === 'string' ? storefront.description : '', heroSlides: Array.isArray(storefront.heroSlides) ? storefront.heroSlides : [], promoCards: Array.isArray(storefront.promoCards) ? storefront.promoCards : [], homeSections: storefront.homeSections ?? {}, returnWindowDays: returnDays(settings), branches };
};

const getDefaultStorefront = async () => {
  const business = await storeBusiness();
  return getStorefront(business.slug);
};

const SORTS = {
  name: [{ name: 'asc' }, { id: 'asc' }],
  'name-desc': [{ name: 'desc' }, { id: 'asc' }],
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
} satisfies Record<string, Prisma.ProductOrderByWithRelationInput[]>;

/** Price and stock depend on the branches, so the database cannot filter or sort by them. Returns the matching product IDs in order. */
const matchOffers = async (where: Prisma.ProductWhereInput, query: TStorefrontListQuery) => {
  const rows = await prisma.product.findMany({
    where,
    orderBy: query.sort === 'price' || query.sort === 'price-desc' ? SORTS.name : SORTS[query.sort],
    select: {
      id: true,
      branchProducts: productSelect.branchProducts,
      variants: { where: productSelect.variants.where, select: { basePrice: true, inventoryBalances: productSelect.variants.select.inventoryBalances } },
    },
  });
  const matches = rows.flatMap(({ id, variants, branchProducts }) => {
    const offers = variants.map((variant) => offerOf(variant, branchProducts, query.branchId))
      .filter(({ price, availableQuantity }) => (query.minPrice === undefined || price.gte(query.minPrice))
        && (query.maxPrice === undefined || price.lte(query.maxPrice))
        && (!query.inStock || availableQuantity > 0));
    return offers.length ? [{ id, price: Math.min(...offers.map(({ price }) => price.toNumber())) }] : [];
  });
  if (query.sort === 'price') matches.sort((left, right) => left.price - right.price);
  if (query.sort === 'price-desc') matches.sort((left, right) => right.price - left.price);
  return matches.map(({ id }) => id);
};

const listProducts = async (businessSlug: string, query: TStorefrontListQuery) => {
  const business = await getBusiness(businessSlug);
  if (query.branchId) await ensureBranch(business.id, query.branchId);
  const where: Prisma.ProductWhereInput = {
    ...listedProductWhere(business.id, query.branchId),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    AND: [
      ...(query.categorySlug ? [{ category: { OR: [{ slug: query.categorySlug }, { parent: { slug: query.categorySlug } }] } }] : []),
      // Every word must be found somewhere, in any order.
      ...(query.search ?? '').split(/\s+/).filter(Boolean).map((word): Prisma.ProductWhereInput => {
        const contains = { contains: word, mode: 'insensitive' as const };
        return { OR: [{ name: contains }, { description: contains }, { sku: contains }, { category: { name: contains } }, { variants: { some: { variantName: contains, status: 'ACTIVE', deletedAt: null } } }] };
      }),
    ],
  };
  const skip = (query.page - 1) * query.limit;
  let total: number;
  let products: Prisma.ProductGetPayload<{ select: typeof productSelect }>[];
  if (query.sort === 'price' || query.sort === 'price-desc' || query.inStock || query.minPrice !== undefined || query.maxPrice !== undefined) {
    const ids = await matchOffers(where, query);
    const shown = ids.slice(skip, skip + query.limit);
    total = ids.length;
    products = (await prisma.product.findMany({ where: { id: { in: shown } }, select: productSelect })).sort((left, right) => shown.indexOf(left.id) - shown.indexOf(right.id));
  } else {
    [total, products] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({ where, select: productSelect, orderBy: SORTS[query.sort], skip, take: query.limit }),
    ]);
  }
  return {
    items: products.map((product) => shapeProduct(product, query.branchId)),
    pagination: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) },
  };
};

const listCategories = async (businessSlug: string, branchId?: string) => {
  const business = await getBusiness(businessSlug);
  if (branchId) await ensureBranch(business.id, branchId);
  return prisma.category.findMany({
    where: {
      businessId: business.id,
      status: 'ACTIVE',
      deletedAt: null,
      products: { some: listedProductWhere(business.id, branchId) },
    },
    select: { id: true, name: true, slug: true, parentId: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
};

const listBranches = async (businessSlug: string) => {
  const business = await getBusiness(businessSlug);
  return prisma.branch.findMany({
    where: { businessId: business.id, status: 'ACTIVE', deletedAt: null },
    select: { id: true, name: true, code: true, address: true, phone: true },
    orderBy: [{ name: 'asc' }, { code: 'asc' }],
  });
};

const getProduct = async (businessSlug: string, productSlug: string, branchId?: string) => {
  const business = await getBusiness(businessSlug);
  if (branchId) await ensureBranch(business.id, branchId);
  const product = await prisma.product.findFirst({
    where: { ...publicProductWhere(business.id, branchId), slug: productSlug },
    select: productSelect,
  });
  if (!product) throw notFound();
  const branches = await prisma.branch.findMany({
    where: { id: { in: product.branchProducts.map((item) => item.branchId) }, status: 'ACTIVE', deletedAt: null },
    select: { id: true, name: true, address: true },
    orderBy: [{ name: 'asc' }, { code: 'asc' }],
  });
  return {
    ...shapeProduct(product, branchId),
    branches: branches.map((branch) => ({
      ...branch,
      variants: shapeProduct(product, branch.id).variants.map(({ id, price, availableQuantity = 0 }) => ({ variantId: id, price, availableQuantity })),
    })),
  };
};

const getBranchAvailability = async (businessSlug: string, branchId: string) => {
  const business = await getBusiness(businessSlug);
  const branch = await ensureBranch(business.id, branchId);
  const balances = await prisma.inventoryBalance.findMany({
    where: {
      branchId: branch.id,
      variant: {
        status: 'ACTIVE',
        deletedAt: null,
        product: publicProductWhere(business.id, branchId),
      },
    },
    select: { variantId: true, quantityOnHand: true, quantityReserved: true, quantityDamaged: true },
  });
  return {
    branch,
    variants: balances.map((balance) => ({
      variantId: balance.variantId,
      availableQuantity: Math.max(0, balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged),
    })),
  };
};

/** Branches that sell every item and have enough free stock of each one right now. */
const listPickupBranches = async (businessSlug: string, { items }: TPickupBranches) => {
  const business = await getBusiness(businessSlug);
  const wanted = new Map<string, number>();
  for (const item of items) wanted.set(item.variantId, (wanted.get(item.variantId) ?? 0) + item.quantity);
  const [branches, variants] = await Promise.all([
    listBranches(businessSlug),
    prisma.productVariant.findMany({
      where: { id: { in: [...wanted.keys()] }, businessId: business.id, status: 'ACTIVE', deletedAt: null, product: publicProductWhere(business.id) },
      select: {
        id: true,
        product: { select: { branchProducts: { where: { status: 'ACTIVE', isAvailable: true }, select: { branchId: true } } } },
        inventoryBalances: { select: { branchId: true, quantityOnHand: true, quantityReserved: true, quantityDamaged: true } },
      },
    }),
  ]);
  if (variants.length !== wanted.size) return [];
  return branches.filter((branch) => variants.every((variant) => {
    const balance = variant.inventoryBalances.find((item) => item.branchId === branch.id);
    return balance !== undefined
      && variant.product.branchProducts.some((item) => item.branchId === branch.id)
      && balance.quantityOnHand - balance.quantityReserved - balance.quantityDamaged >= (wanted.get(variant.id) ?? 0);
  }));
};

export const StorefrontService = { listPickupBranches, getStorefront, getDefaultStorefront, listProducts, listCategories, listBranches, getProduct, getBranchAvailability, updateBranding, assertCanManageStorefront };
